'use client';

import { useState } from 'react';
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, CAJA_TEXTO } from './estilos';

type Props = {
  etiqueta: string;
  boton: string;
  /** Devuelve el motivo del fallo, o null si se envió. */
  onEnviar: (texto: string) => Promise<string | null>;
  onCancelar?: () => void;
};

const MAX_COMENTARIO = 2200;

export default function FormularioTexto({ etiqueta, boton, onEnviar, onCancelar }: Props) {
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function enviar() {
    setEnviando(true);
    setError(null);
    const fallo = await onEnviar(texto.trim());
    setEnviando(false);
    if (fallo) setError(fallo);
    else setTexto('');
  }

  return (
    <div className="mt-2">
      <label className="block">
        <span className="text-xs font-semibold tracking-wide text-zinc-600 uppercase dark:text-zinc-400">
          {etiqueta}
        </span>
        <textarea
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          rows={2}
          maxLength={MAX_COMENTARIO}
          className={`mt-1 ${CAJA_TEXTO}`}
        />
      </label>
      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => void enviar()}
          disabled={enviando || !texto.trim()}
          className={BOTON_PRIMARIO}
        >
          {enviando ? 'Enviando…' : boton}
        </button>
        {onCancelar && (
          <button type="button" onClick={onCancelar} disabled={enviando} className={BOTON_SECUNDARIO}>
            Cancelar
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
