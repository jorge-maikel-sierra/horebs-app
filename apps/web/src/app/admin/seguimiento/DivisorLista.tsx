'use client';

import {
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { ANILLO } from './estilos';

const CLAVE = 'horebs-seguimiento-ancho-lista';
export const ANCHO_LISTA_INICIAL = 384;
// Por debajo de esto las pestañas (Por atender, Todas, Con el bot) se cortan.
const ANCHO_MINIMO = 320;
const ANCHO_MAXIMO = 600;
// El chat nunca queda más angosto que esto, para que el cuadro de escribir quepa.
const ANCHO_MINIMO_CHAT = 360;
const PASO_TECLADO = 24;

function acotar(ancho: number, total: number): number {
  const maximo = Math.min(ANCHO_MAXIMO, total - ANCHO_MINIMO_CHAT);
  return Math.round(Math.max(ANCHO_MINIMO, Math.min(maximo, ancho)));
}

/** Ancho de la lista de chats, elegido arrastrando el divisor y recordado en este navegador. */
export function useAnchoLista(): [number, (ancho: number) => void] {
  // El panel solo se pinta en el cliente (RequireRol espera la sesión), así
  // que leer localStorage al iniciar no descuadra la hidratación.
  const [ancho, setAncho] = useState(() => {
    try {
      const guardado = Number(localStorage.getItem(CLAVE));
      return guardado > 0 ? guardado : ANCHO_LISTA_INICIAL;
    } catch {
      return ANCHO_LISTA_INICIAL;
    }
  });

  function cambiar(nuevo: number) {
    setAncho(nuevo);
    try {
      localStorage.setItem(CLAVE, String(nuevo));
    } catch {
      // Igual cambia en pantalla; solo no se recuerda.
    }
  }

  return [ancho, cambiar];
}

export default function DivisorLista({
  ancho,
  onCambiar,
}: {
  ancho: number;
  onCambiar: (ancho: number) => void;
}) {
  const [arrastrando, setArrastrando] = useState(false);

  function totalDe(el: HTMLElement): number {
    return el.parentElement?.clientWidth ?? window.innerWidth;
  }

  function alPresionar(e: PointerEvent<HTMLDivElement>) {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    setArrastrando(true);
  }

  function alMover(e: PointerEvent<HTMLDivElement>) {
    if (!arrastrando) return;
    const caja = e.currentTarget.parentElement?.getBoundingClientRect();
    if (!caja) return;
    onCambiar(acotar(e.clientX - caja.left, caja.width));
  }

  function alSoltar(e: PointerEvent<HTMLDivElement>) {
    e.currentTarget.releasePointerCapture(e.pointerId);
    setArrastrando(false);
  }

  function alTeclear(e: KeyboardEvent<HTMLDivElement>) {
    const total = totalDe(e.currentTarget);
    const destinos: Record<string, number> = {
      ArrowLeft: ancho - PASO_TECLADO,
      ArrowRight: ancho + PASO_TECLADO,
      Home: ANCHO_MINIMO,
      End: ANCHO_MAXIMO,
    };
    const destino = destinos[e.key];
    if (destino === undefined) return;
    e.preventDefault();
    onCambiar(acotar(destino, total));
  }

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Ancho de la lista de conversaciones"
      aria-valuenow={ancho}
      aria-valuemin={ANCHO_MINIMO}
      aria-valuemax={ANCHO_MAXIMO}
      tabIndex={0}
      title="Arrastra para cambiar el ancho · doble clic para volver al inicial"
      onPointerDown={alPresionar}
      onPointerMove={alMover}
      onPointerUp={alSoltar}
      onPointerCancel={alSoltar}
      onDoubleClick={(e) =>
        onCambiar(acotar(ANCHO_LISTA_INICIAL, totalDe(e.currentTarget)))
      }
      onKeyDown={alTeclear}
      // Zona de agarre de 12 px centrada sobre el borde; la línea visible es de 1 px.
      className={`group relative z-10 -mx-1.5 hidden w-3 shrink-0 cursor-col-resize touch-none select-none md:block ${ANILLO}`}
    >
      <span
        aria-hidden="true"
        className={`absolute inset-y-0 left-1/2 -translate-x-1/2 transition-[width,background-color] ${
          arrastrando
            ? 'w-1 bg-[var(--accent-ink)]'
            : 'w-px bg-zinc-200 group-hover:w-1 group-hover:bg-[var(--accent-ink)]/60 dark:bg-zinc-800'
        }`}
      />
      <span
        aria-hidden="true"
        className="absolute top-1/2 left-1/2 h-8 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-zinc-300 opacity-70 transition-opacity group-hover:opacity-100 dark:bg-zinc-600"
      />
    </div>
  );
}
