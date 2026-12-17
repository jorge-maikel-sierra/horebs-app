'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import type { User } from '@supabase/supabase-js';
import Aviso from '@/components/tienda/Aviso';
import FotoPerfil from '@/components/tienda/FotoPerfil';
import Icono from '@/components/tienda/Icono';
import Pagina from '@/components/tienda/Pagina';
import { BOTON_SECUNDARIO, BOTON_TEXTO, TARJETA } from '@/components/tienda/estilos';
import { supabase } from '@/lib/supabase';
import { useRol } from '@/lib/use-rol';
import { datosDeUsuario } from '@/lib/usuario';
import CambiarCorreo from './CambiarCorreo';
import DatosPersonales from './DatosPersonales';
import FormularioPassword from './FormularioPassword';

function Desplegable({ titulo, detalle, children }: { titulo: string; detalle: string; children: ReactNode }) {
  return (
    <details className="group border-t border-linea first:border-t-0">
      <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 rounded-control px-5 py-3 [&::-webkit-details-marker]:hidden">
        <span className="min-w-0">
          <span className="block text-titular">{titulo}</span>
          <span className="block truncate text-apoyo text-tinta-2">{detalle}</span>
        </span>
        <span className="text-tinta-2 transition-transform duration-200 group-open:rotate-180 motion-reduce:transition-none">
          <Icono nombre="abajo" />
        </span>
      </summary>
      <div className="px-5 pt-1 pb-5">{children}</div>
    </details>
  );
}

export default function Perfil({ user }: { user: User }) {
  const { rol } = useRol();
  const [passwordLista, setPasswordLista] = useState(false);
  const { nombre, apellido, correo, foto } = datosDeUsuario(user);
  const esPersonal = rol === 'admin' || rol === 'empleado';

  return (
    <Pagina ancho="lectura">
      <div data-ph-mask className="flex items-center gap-4">
        <FotoPerfil foto={foto} nombre={nombre} correo={correo} className="size-16" />
        <div className="min-w-0">
          <h1 className="truncate text-titulo-hoja">{`${nombre} ${apellido}`.trim() || correo}</h1>
          <p className="truncate text-apoyo text-tinta-2">{correo}</p>
        </div>
      </div>

      {esPersonal && (
        <Link href="/admin" className={`${BOTON_SECUNDARIO} mt-5 w-full`}>
          Ir al panel de administración
        </Link>
      )}

      <section aria-labelledby="titulo-datos" className={`${TARJETA} mt-5 p-5`}>
        <h2 id="titulo-datos" className="text-titulo-hoja">
          Tus datos
        </h2>
        <p className="mt-1 mb-4 text-apoyo text-tinta-2">
          Los usamos para llenar tus próximos pedidos.
        </p>
        <DatosPersonales user={user} />
      </section>

      <section aria-label="Acceso a la cuenta" className={`${TARJETA} mt-3`}>
        <Desplegable titulo="Correo" detalle={correo}>
          <CambiarCorreo actual={correo} />
        </Desplegable>
        <Desplegable titulo="Contraseña" detalle="Cámbiala cuando quieras">
          {passwordLista && (
            <div className="mb-4">
              <Aviso tono="exito">Cambiamos tu contraseña.</Aviso>
            </div>
          )}
          <FormularioPassword
            boton="Cambiar contraseña"
            claseBoton={BOTON_SECUNDARIO}
            onListo={() => setPasswordLista(true)}
          />
        </Desplegable>
      </section>

      <div className="mt-4 text-center">
        <button type="button" onClick={() => supabase.auth.signOut()} className={BOTON_TEXTO}>
          Cerrar sesión
        </button>
      </div>
    </Pagina>
  );
}
