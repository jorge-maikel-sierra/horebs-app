'use client';

import { useState, type FormEvent } from 'react';
import Aviso from '@/components/tienda/Aviso';
import Campo from '@/components/tienda/Campo';
import { BOTON_SECUNDARIO } from '@/components/tienda/estilos';
import { errorAcceso } from '@/lib/error-acceso';
import { supabase } from '@/lib/supabase';

export default function CambiarCorreo({ actual }: { actual: string }) {
  const [correo, setCorreo] = useState(actual);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<{ tono: 'exito' | 'peligro'; texto: string } | null>(null);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setAviso(null);
    if (!correo.trim()) {
      setAviso({ tono: 'peligro', texto: 'Escribe tu correo.' });
      return;
    }
    setGuardando(true);
    const { error } = await supabase.auth.updateUser({ email: correo.trim() });
    setAviso(
      error
        ? { tono: 'peligro', texto: errorAcceso(error) }
        : {
            tono: 'exito',
            texto: 'Listo. Si hay que confirmarlo, te llega un enlace a tu bandeja de entrada.',
          },
    );
    setGuardando(false);
  }

  return (
    <form onSubmit={guardar} noValidate className="space-y-4">
      <Campo
        id="cuenta-correo"
        etiqueta="Correo"
        type="email"
        inputMode="email"
        autoComplete="email"
        value={correo}
        onChange={setCorreo}
      />
      {aviso && <Aviso tono={aviso.tono}>{aviso.texto}</Aviso>}
      <button type="submit" disabled={guardando} className={BOTON_SECUNDARIO}>
        {guardando ? 'Guardando…' : 'Cambiar correo'}
      </button>
    </form>
  );
}
