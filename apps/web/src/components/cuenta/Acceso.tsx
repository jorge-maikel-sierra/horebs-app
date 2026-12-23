'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Aviso from '@/components/tienda/Aviso';
import BotonGoogle, { Separador } from '@/components/tienda/BotonGoogle';
import Campo from '@/components/tienda/Campo';
import Pagina from '@/components/tienda/Pagina';
import Segmentado from '@/components/tienda/Segmentado';
import { BOTON_PRINCIPAL, BOTON_TEXTO, TARJETA } from '@/components/tienda/estilos';
import { errorAcceso } from '@/lib/error-acceso';
import { supabase } from '@/lib/supabase';
import { MINIMO_PASSWORD } from './FormularioPassword';

type Modo = 'login' | 'registro';
type CampoAcceso = 'nombre' | 'apellido' | 'correo' | 'password';

const MODOS: { valor: Modo; texto: string }[] = [
  { valor: 'login', texto: 'Iniciar sesión' },
  { valor: 'registro', texto: 'Crear cuenta' },
];
const ORDEN: CampoAcceso[] = ['nombre', 'apellido', 'correo', 'password'];

export default function Acceso() {
  const router = useRouter();
  const [modo, setModo] = useState<Modo>('login');
  const [datos, setDatos] = useState({ nombre: '', apellido: '', correo: '', password: '' });
  const [errores, setErrores] = useState<Partial<Record<CampoAcceso, string>>>({});
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<{ tono: 'exito' | 'peligro'; texto: string } | null>(null);
  const registro = modo === 'registro';

  const campo = (clave: CampoAcceso) => ({
    id: `acceso-${clave}`,
    value: datos[clave],
    error: errores[clave],
    onChange: (valor: string) => {
      setDatos((d) => ({ ...d, [clave]: valor }));
      if (errores[clave]) setErrores((e) => ({ ...e, [clave]: undefined }));
    },
  });

  /** Muestra cada error en su campo y lleva el foco al primero. */
  function mostrarErrores(nuevos: typeof errores) {
    setErrores(nuevos);
    const primero = ORDEN.find((c) => nuevos[c]);
    if (primero) document.getElementById(`acceso-${primero}`)?.focus();
    return Boolean(primero);
  }

  async function registrar(email: string, password: string) {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { nombre: datos.nombre.trim(), apellido: datos.apellido.trim() } },
    });
    if (error) setAviso({ tono: 'peligro', texto: errorAcceso(error) });
    else if (!data.session) {
      setAviso({
        tono: 'exito',
        texto: 'Creamos tu cuenta. Confirma el correo que te enviamos y ya puedes entrar.',
      });
    }
  }

  async function iniciar(email: string, password: string) {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setAviso({ tono: 'peligro', texto: errorAcceso(error) });
      return;
    }
    // El personal va directo al panel; el resto se queda en su cuenta.
    const { data: perfil } = await supabase
      .from('perfiles_staff')
      .select('rol')
      .eq('id', data.user.id)
      .maybeSingle();
    if (perfil?.rol) router.push('/admin');
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setAviso(null);
    const correo = datos.correo.trim();
    const password = datos.password.trim();
    const hayErrores = mostrarErrores({
      nombre: registro && !datos.nombre.trim() ? 'Escribe tu nombre.' : undefined,
      apellido: registro && !datos.apellido.trim() ? 'Escribe tu apellido.' : undefined,
      correo: correo ? undefined : 'Escribe tu correo.',
      password:
        password.length < MINIMO_PASSWORD
          ? `La contraseña tiene al menos ${MINIMO_PASSWORD} caracteres.`
          : undefined,
    });
    if (hayErrores) return;

    setEnviando(true);
    await (registro ? registrar : iniciar)(correo, password);
    setEnviando(false);
  }

  async function recuperar() {
    setAviso(null);
    const correo = datos.correo.trim();
    if (mostrarErrores({ correo: correo ? undefined : 'Escribe tu correo y toca de nuevo.' })) return;

    setEnviando(true);
    const { error } = await supabase.auth.resetPasswordForEmail(correo, {
      redirectTo: `${window.location.origin}/cuenta/restablecer`,
    });
    setAviso(
      error
        ? { tono: 'peligro', texto: errorAcceso(error) }
        : {
            tono: 'exito',
            texto: 'Si ese correo tiene una cuenta, te enviamos un enlace para cambiar la contraseña.',
          },
    );
    setEnviando(false);
  }

  return (
    <Pagina ancho="angosta">
      <h1 className="text-titulo-grande">Tu cuenta</h1>
      <p className="mt-2 text-tinta-2">
        Guarda tus datos una vez y pide más rápido. No la necesitas para hacer un pedido.
      </p>

      <div className={`${TARJETA} mt-5 space-y-5 p-5`}>
        <Segmentado
          etiqueta="¿Ya tienes cuenta?"
          opciones={MODOS}
          valor={modo}
          onCambiar={(m) => {
            setModo(m);
            setErrores({});
            setAviso(null);
          }}
        />
        <BotonGoogle volverA="/cuenta" />
        <Separador>o con tu correo</Separador>

        <form onSubmit={enviar} noValidate className="space-y-4">
          {registro && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo {...campo('nombre')} etiqueta="Nombre" autoComplete="given-name" />
              <Campo {...campo('apellido')} etiqueta="Apellido" autoComplete="family-name" />
            </div>
          )}
          <Campo
            {...campo('correo')}
            etiqueta="Correo"
            type="email"
            inputMode="email"
            autoComplete="email"
          />
          <Campo
            {...campo('password')}
            etiqueta="Contraseña"
            type="password"
            autoComplete={registro ? 'new-password' : 'current-password'}
            pista={registro ? `Mínimo ${MINIMO_PASSWORD} caracteres.` : undefined}
          />
          {aviso && <Aviso tono={aviso.tono}>{aviso.texto}</Aviso>}
          <button type="submit" disabled={enviando} className={`${BOTON_PRINCIPAL} w-full`}>
            {enviando ? 'Un momento…' : registro ? 'Crear cuenta' : 'Iniciar sesión'}
          </button>
          {!registro && (
            <button
              type="button"
              onClick={recuperar}
              disabled={enviando}
              className={`${BOTON_TEXTO} w-full justify-center`}
            >
              Olvidé mi contraseña
            </button>
          )}
        </form>
      </div>
    </Pagina>
  );
}
