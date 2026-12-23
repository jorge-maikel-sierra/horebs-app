'use client';

import { useState, type FormEvent } from 'react';
import Aviso from '@/components/tienda/Aviso';
import Campo from '@/components/tienda/Campo';
import { errorAcceso } from '@/lib/error-acceso';
import { supabase } from '@/lib/supabase';

export const MINIMO_PASSWORD = 6;

/** Nueva contraseña, en la cuenta y al volver del enlace de recuperación. */
export default function FormularioPassword({
  boton,
  claseBoton,
  onListo,
}: {
  boton: string;
  claseBoton: string;
  onListo: () => void;
}) {
  const [nueva, setNueva] = useState('');
  const [confirmar, setConfirmar] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (nueva.length < MINIMO_PASSWORD) {
      setError(`La contraseña debe tener al menos ${MINIMO_PASSWORD} caracteres.`);
      return;
    }
    if (nueva !== confirmar) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    setEnviando(true);
    const { error: errorUpdate } = await supabase.auth.updateUser({ password: nueva });
    setEnviando(false);
    if (errorUpdate) {
      setError(errorAcceso(errorUpdate));
      return;
    }
    setNueva('');
    setConfirmar('');
    onListo();
  }

  return (
    <form onSubmit={guardar} noValidate className="space-y-4">
      <Campo
        id="password-nueva"
        etiqueta="Contraseña nueva"
        type="password"
        autoComplete="new-password"
        value={nueva}
        onChange={setNueva}
        pista={`Mínimo ${MINIMO_PASSWORD} caracteres.`}
      />
      <Campo
        id="password-confirmar"
        etiqueta="Repite la contraseña"
        type="password"
        autoComplete="new-password"
        value={confirmar}
        onChange={setConfirmar}
      />
      {error && <Aviso tono="peligro">{error}</Aviso>}
      <button type="submit" disabled={enviando} className={claseBoton}>
        {enviando ? 'Guardando…' : boton}
      </button>
    </form>
  );
}
