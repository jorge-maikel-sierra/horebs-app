'use client';

import { useState } from 'react';
import { ANILLO } from './estilos';
import GestorRespuestas from './GestorRespuestas';
import type { RespuestaRapida } from './tipos';
import type { Rapidas } from './use-respuestas-rapidas';

export default function PanelRespuestas({
  sugeridas,
  rapidas,
  onElegir,
}: {
  sugeridas: RespuestaRapida[];
  rapidas: Rapidas;
  onElegir: (texto: string) => void;
}) {
  const [gestionando, setGestionando] = useState(false);
  return (
    <div className="mb-2 overflow-hidden rounded-2xl border border-zinc-300 bg-white dark:border-zinc-700 dark:bg-zinc-900">
      <ul className="max-h-52 overflow-y-auto">
        {sugeridas.map((r) => (
          <li key={r.id}>
            <button
              type="button"
              onClick={() => onElegir(r.texto)}
              className={`block min-h-11 w-full px-4 py-2 text-left hover:bg-zinc-100 dark:hover:bg-zinc-800 ${ANILLO}`}
            >
              <span className="font-mono text-sm font-semibold text-[var(--accent-ink)]">
                /{r.atajo}
              </span>
              <span className="block truncate text-sm text-zinc-700 dark:text-zinc-300">
                {r.texto}
              </span>
            </button>
          </li>
        ))}
        {sugeridas.length === 0 && (
          <li className="px-4 py-3 text-sm text-zinc-600 dark:text-zinc-400">
            {rapidas.error ?? 'No hay respuestas con ese atajo.'}
          </li>
        )}
      </ul>
      <button
        type="button"
        onClick={() => setGestionando(true)}
        className={`min-h-10 w-full border-t border-zinc-200 px-4 text-sm font-semibold text-zinc-700 dark:border-zinc-800 dark:text-zinc-300 ${ANILLO}`}
      >
        Crear o editar respuestas
      </button>
      {gestionando && (
        <GestorRespuestas rapidas={rapidas} onCerrar={() => setGestionando(false)} />
      )}
    </div>
  );
}
