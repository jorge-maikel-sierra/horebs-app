'use client';

import { useId } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { tocar } from '@/lib/retroalimentacion';

/** Control segmentado de período, compartido por las vistas de Marketing. */
export default function SelectorRango<T extends number>({
  opciones,
  dias,
  onCambiar,
  ancho,
}: {
  opciones: readonly { dias: T; etiqueta: string }[];
  dias: T;
  onCambiar: (d: T) => void;
  ancho?: boolean;
}) {
  const reducir = useReducedMotion();
  const id = useId();
  return (
    <div
      role="radiogroup"
      aria-label="Período"
      className={`pestanas flex rounded-xl bg-zinc-100 p-1 dark:bg-zinc-900 ${ancho ? 'w-full' : ''}`}
    >
      {opciones.map((r) => {
        const sel = r.dias === dias;
        return (
          <button
            key={r.dias}
            type="button"
            role="radio"
            aria-checked={sel}
            onClick={() => {
              if (!sel) tocar();
              onCambiar(r.dias);
            }}
            data-pestana
            className={`relative h-9 rounded-lg px-3.5 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-brand-orange/60 focus-visible:outline-none ${
              ancho ? 'flex-1' : ''
            } ${sel ? 'text-zinc-900 dark:text-zinc-50' : 'text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200'}`}
          >
            {sel && (
              <motion.span
                layoutId={`rango-${id}`}
                transition={reducir ? { duration: 0 } : { type: 'spring', bounce: 0.18, duration: 0.4 }}
                className="pestana-pildora absolute inset-0 rounded-lg bg-white shadow-sm dark:bg-zinc-700"
              />
            )}
            <span className="relative">{r.etiqueta}</span>
          </button>
        );
      })}
    </div>
  );
}
