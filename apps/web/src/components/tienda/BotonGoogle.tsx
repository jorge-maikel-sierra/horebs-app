'use client';

import { useState } from 'react';
import ModalCargando from '@/components/ModalCargando';
import { supabase } from '@/lib/supabase';
import IconoMarca from './IconoMarca';
import { BOTON_SECUNDARIO } from './estilos';

export default function BotonGoogle({ volverA }: { volverA: `/${string}` }) {
  const [cargando, setCargando] = useState(false);

  async function iniciar() {
    setCargando(true);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}${volverA}` },
    });
    // Si falla no hay redirección, así que hay que apagar el modal a mano.
    if (error) setCargando(false);
  }

  return (
    <>
      <button
        type="button"
        onClick={iniciar}
        disabled={cargando}
        className={`${BOTON_SECUNDARIO} w-full`}
      >
        <IconoMarca marca="google" />
        Continuar con Google
      </button>
      {cargando && <ModalCargando mensaje="Conectando con Google…" />}
    </>
  );
}

/** Separa la entrada con Google del formulario a mano. */
export function Separador({ children }: { children: string }) {
  return (
    <div className="flex items-center gap-3 text-nota text-tinta-2">
      <span className="h-px flex-1 bg-linea" />
      {children}
      <span className="h-px flex-1 bg-linea" />
    </div>
  );
}
