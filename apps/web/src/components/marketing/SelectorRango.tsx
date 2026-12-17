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
      className={`flex rounded-full bg-relleno p-1 ${ancho ? 'w-full' : ''}`}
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
            className={`relative h-10 rounded-full px-3.5 max-[359px]:px-2 text-apoyo whitespace-nowrap ${
              ancho ? 'flex-1' : ''
            } ${sel ? 'font-semibold text-tinta' : 'text-tinta-2 hover:text-tinta'}`}
          >
            {sel && (
              <motion.span
                layoutId={`rango-${id}`}
                transition={reducir ? { duration: 0 } : { type: 'spring', bounce: 0.18, duration: 0.4 }}
                className="absolute inset-0 rounded-full bg-pastilla shadow-(--sombra-pastilla)"
              />
            )}
            <span className="relative">{r.etiqueta}</span>
          </button>
        );
      })}
    </div>
  );
}
