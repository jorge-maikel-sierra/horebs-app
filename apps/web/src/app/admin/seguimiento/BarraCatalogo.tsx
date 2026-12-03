'use client';

import { useState } from 'react';
import { ANILLO } from './estilos';
import { URL_CATALOGO } from './tipos';

const BOTON = `btn-press inline-flex min-h-10 items-center gap-2 rounded-full border border-zinc-300 bg-white px-3.5 text-sm font-semibold text-zinc-800 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 ${ANILLO}`;

export default function BarraCatalogo({
  enviar,
}: {
  enviar: () => Promise<string | null>;
}) {
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<{ texto: string; error: boolean } | null>(
    null,
  );

  async function mandar() {
    setEnviando(true);
    setAviso(null);
    const fallo = await enviar();
    setEnviando(false);
    setAviso(
      fallo
        ? { texto: fallo, error: true }
        : { texto: 'Catálogo enviado.', error: false },
    );
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(URL_CATALOGO);
      setAviso({ texto: 'Enlace copiado.', error: false });
    } catch {
      setAviso({ texto: `Copia el enlace: ${URL_CATALOGO}`, error: true });
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" onClick={mandar} disabled={enviando} className={BOTON}>
        📖 {enviando ? 'Enviando…' : 'Enviar catálogo'}
      </button>
      <button type="button" onClick={copiar} className={BOTON}>
        🔗 Copiar enlace
      </button>
      {aviso && (
        <p
          role={aviso.error ? 'alert' : 'status'}
          className={`text-sm ${aviso.error ? 'text-red-700 dark:text-red-400' : 'text-zinc-600 dark:text-zinc-400'}`}
        >
          {aviso.texto}
        </p>
      )}
    </div>
  );
}
