'use client';

import { useState, type FormEvent } from 'react';
import type { User } from '@supabase/supabase-js';
import Aviso from '@/components/tienda/Aviso';
import Campo from '@/components/tienda/Campo';
import { BOTON_PRINCIPAL } from '@/components/tienda/estilos';
import { errorAcceso } from '@/lib/error-acceso';
import { datosDeUsuario } from '@/lib/usuario';
import { supabase } from '@/lib/supabase';

export default function DatosPersonales({ user }: { user: User }) {
  const [datos, setDatos] = useState(() => datosDeUsuario(user));
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<{ tono: 'exito' | 'peligro'; texto: string } | null>(null);

  const campo = (clave: 'nombre' | 'apellido' | 'telefono' | 'direccion') => ({
    id: `perfil-${clave}`,
    value: datos[clave],
    onChange: (valor: string) => setDatos((d) => ({ ...d, [clave]: valor })),
  });

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setAviso(null);
    if (!datos.nombre.trim() || !datos.apellido.trim()) {
      setAviso({ tono: 'peligro', texto: 'Escribe tu nombre y tu apellido.' });
      return;
    }
    setGuardando(true);
    const { error } = await supabase.auth.updateUser({
      data: {
        nombre: datos.nombre.trim(),
        apellido: datos.apellido.trim(),
        telefono: datos.telefono.trim() || null,
        direccion: datos.direccion.trim() || null,
      },
    });
    setAviso(
      error
        ? { tono: 'peligro', texto: errorAcceso(error) }
        : { tono: 'exito', texto: 'Guardamos tus datos.' },
    );
    setGuardando(false);
  }

  return (
    <form onSubmit={guardar} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo {...campo('nombre')} etiqueta="Nombre" autoComplete="given-name" />
        <Campo {...campo('apellido')} etiqueta="Apellido" autoComplete="family-name" />
      </div>
      <Campo
        {...campo('telefono')}
        etiqueta="WhatsApp"
        opcional
        type="tel"
        inputMode="tel"
        autoComplete="tel"
      />
      <Campo
        {...campo('direccion')}
        etiqueta="Dirección"
        opcional
        autoComplete="street-address"
        pista="Calle o carrera, barrio y una referencia."
      />
      {aviso && <Aviso tono={aviso.tono}>{aviso.texto}</Aviso>}
      <button type="submit" disabled={guardando} className={`${BOTON_PRINCIPAL} w-full sm:w-auto`}>
        {guardando ? 'Guardando…' : 'Guardar cambios'}
      </button>
    </form>
  );
}
