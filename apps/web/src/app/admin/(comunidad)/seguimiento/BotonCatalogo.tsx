'use client';

import { useState } from 'react';
import { IconCatalogo } from './iconos';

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
      className={`presionable inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full text-apoyo font-semibold text-tinta disabled:opacity-60 bg-relleno ${
        conTexto ? 'h-11 min-w-11 px-3' : 'size-11'
      }`}
    >
      <IconCatalogo className="h-5 w-5" />
      {conTexto && (
        <span className="hidden sm:inline">
          {enviando ? 'Enviando…' : 'Catálogo'}
        </span>
      )}
    </button>
  );
}
