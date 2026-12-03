'use client';

import { useState } from 'react';
import { ANILLO } from './estilos';

export type AvisoCatalogo = { texto: string; error: boolean } | null;

/** Botón de enviar el catálogo: redondo junto al cuadro de escribir, o con texto. */
export default function BotonCatalogo({
  enviar,
  onAviso,
  conTexto = false,
}: {
  enviar: () => Promise<string | null>;
  onAviso: (aviso: AvisoCatalogo) => void;
  conTexto?: boolean;
}) {
  const [enviando, setEnviando] = useState(false);

  async function mandar() {
    setEnviando(true);
    onAviso(null);
    const fallo = await enviar();
    setEnviando(false);
    onAviso(
      fallo
        ? { texto: fallo, error: true }
        : { texto: 'Catálogo enviado.', error: false },
    );
  }

  return (
    <button
      type="button"
      onClick={mandar}
      disabled={enviando}
      aria-label={conTexto ? undefined : 'Enviar catálogo'}
      title="Enviar catálogo"
      className={`btn-press inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full border border-zinc-300 bg-white text-sm font-semibold text-zinc-800 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 ${
        conTexto ? 'h-10 px-3' : 'h-10 w-10 text-base'
      } ${ANILLO}`}
    >
      <span aria-hidden="true">📖</span>
      {conTexto && (
        <span className="hidden sm:inline">
          {enviando ? 'Enviando…' : 'Catálogo'}
        </span>
      )}
    </button>
  );
}
