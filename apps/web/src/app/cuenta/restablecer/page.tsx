'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import FormularioPassword from '@/components/cuenta/FormularioPassword';
import Aviso from '@/components/tienda/Aviso';
import Pagina from '@/components/tienda/Pagina';
import { BOTON_PRINCIPAL, TARJETA } from '@/components/tienda/estilos';
import { supabase } from '@/lib/supabase';

type Estado = 'verificando' | 'listo' | 'invalido' | 'guardado';

export default function RestablecerPasswordPage() {
  const [estado, setEstado] = useState<Estado>('verificando');

  useEffect(() => {
    const { data: subscripcion } = supabase.auth.onAuthStateChange(
      (event) => {
        if (event === 'PASSWORD_RECOVERY') setEstado('listo');
      },
    );

    // Si el enlace ya estableció la sesión de recuperación antes de que
    // este componente montara el listener, onAuthStateChange no vuelve a
    // disparar — confirmamos con una sesión activa como respaldo.
    const timeout = setTimeout(() => {
      supabase.auth.getSession().then(({ data }) => {
        setEstado((actual) => (actual === 'verificando' && data.session
          ? 'listo'
          : actual === 'verificando'
            ? 'invalido'
            : actual));
      });
    }, 2000);

    return () => {
      subscripcion.subscription.unsubscribe();
      clearTimeout(timeout);
    };
  }, []);

  return (
    <Pagina ancho="angosta">
      <h1 className="text-titulo-grande">Cambia tu contraseña</h1>
      <div className={`${TARJETA} mt-5 p-5`}>
        {estado === 'verificando' && (
          <p role="status" className="text-tinta-2">
            Revisando el enlace…
          </p>
        )}
        {estado === 'listo' && (
          <FormularioPassword
            boton="Guardar contraseña"
            claseBoton={`${BOTON_PRINCIPAL} w-full`}
            onListo={() => setEstado('guardado')}
          />
        )}
        {estado === 'invalido' && (
          <Aviso tono="peligro" titulo="Este enlace ya no sirve">
            Venció o ya se usó. Pide uno nuevo desde tu cuenta.
          </Aviso>
        )}
        {estado === 'guardado' && (
          <Aviso tono="exito" titulo="Cambiamos tu contraseña">
            Desde ahora entra con la nueva.
          </Aviso>
        )}
        {(estado === 'invalido' || estado === 'guardado') && (
          <Link href="/cuenta" className={`${BOTON_PRINCIPAL} mt-4 w-full`}>
            Ir a tu cuenta
          </Link>
        )}
      </div>
    </Pagina>
  );
}
