'use client';

import { useEffect, useRef, type KeyboardEvent } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { tocar } from '@/lib/retroalimentacion';

export type VistaInforme = 'resumen' | 'margen' | 'productos' | 'clientes' | 'bots';

export const VISTAS: { key: VistaInforme; label: string }[] = [
  { key: 'resumen', label: 'Resumen' },
  { key: 'margen', label: 'Margen y demanda' },
  { key: 'productos', label: 'Productos' },
  { key: 'clientes', label: 'Clientes' },
  { key: 'bots', label: 'Bots' },
];

export const idPanel = (v: string, grupo = 'informe') => `panel-${grupo}-${v}`;
const idPestana = (v: string, grupo = 'informe') => `pestana-${grupo}-${v}`;

/**
 * Pestañas ARIA con indicador animado. `grupo` separa los ids y el
 * `layoutId` cuando la usan varias páginas (informes, anuncios).
 */
export default function PestanasInforme<T extends string = VistaInforme>({
  vistas,
  activa,
  onCambiar,
  grupo = 'informe',
  etiqueta = 'Secciones del informe',
  className = '',
  compacta = false,
}: {
  vistas: { key: T; label: string }[];
  activa: T;
  onCambiar: (v: T) => void;
  grupo?: string;
  etiqueta?: string;
  className?: string;
  /** Menos relleno y letra menor, para cuatro pestañas dentro de una tarjeta en teléfono. */
  compacta?: boolean;
}) {
  const reducir = useReducedMotion();
  const refs = useRef<Partial<Record<T, HTMLButtonElement | null>>>({});

  // En una tira que se desliza (teléfono), la pestaña activa se centra:
  // llegar por URL a "Públicos" no la deja escondida fuera de la pantalla.
  useEffect(() => {
    const boton = refs.current[activa];
    const tira = boton?.closest<HTMLElement>('[data-tira-deslizable]');
    if (!boton || !tira || tira.scrollWidth <= tira.clientWidth) return;
    const destino = boton.offsetLeft - (tira.clientWidth - boton.offsetWidth) / 2;
    tira.scrollTo({ left: destino, behavior: reducir ? 'auto' : 'smooth' });
  }, [activa, reducir]);

  function elegir(v: T) {
    if (v !== activa) tocar();
    onCambiar(v);
  }

  // Patrón ARIA de pestañas: flechas, Inicio y Fin mueven el foco y activan.
  function onKeyDown(e: KeyboardEvent) {
    const i = vistas.findIndex((v) => v.key === activa);
    const destino =
      e.key === 'ArrowRight' ? (i + 1) % vistas.length
      : e.key === 'ArrowLeft' ? (i - 1 + vistas.length) % vistas.length
      : e.key === 'Home' ? 0
      : e.key === 'End' ? vistas.length - 1
      : null;
    if (destino === null) return;
    e.preventDefault();
    const v = vistas[destino].key;
    onCambiar(v);
    refs.current[v]?.focus();
  }

  return (
    <div
      role="tablist"
      aria-label={etiqueta}
      onKeyDown={onKeyDown}
      className={`flex ${compacta ? 'rounded-full bg-relleno p-1' : 'gap-1'} ${className}`}
    >
      {vistas.map((v) => {
        const sel = v.key === activa;
        return (
          <button
            key={v.key}
            ref={(el) => {
              refs.current[v.key] = el;
            }}
            id={idPestana(v.key, grupo)}
            type="button"
            role="tab"
            aria-selected={sel}
            aria-controls={idPanel(v.key, grupo)}
            tabIndex={sel ? 0 : -1}
            onClick={() => elegir(v.key)}
            data-pestana
            className={`relative whitespace-nowrap ${
              compacta ? 'h-10 flex-1 rounded-full px-1.5 text-nota' : 'h-11 rounded-foto px-3 text-apoyo'
            } ${
              sel
                ? 'font-semibold text-tinta'
                : 'text-tinta-2 hover:text-tinta'
            }`}
          >
            {sel && (
              <motion.span
                layoutId={`pestana-${grupo}-activa`}
                transition={reducir ? { duration: 0 } : { type: 'spring', bounce: 0.18, duration: 0.4 }}
                className={
                  compacta
                    ? 'absolute inset-0 rounded-full bg-pastilla shadow-(--sombra-pastilla)'
                    : 'absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-acento-tinta'
                }
              />
            )}
            <span className="relative">{v.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function propsPanel(v: string, grupo = 'informe') {
  return {
    id: idPanel(v, grupo),
    role: 'tabpanel',
    'aria-labelledby': idPestana(v, grupo),
    tabIndex: -1,
  } as const;
}
