'use client';

import type { ReactNode } from 'react';
import NavComunidad from '@/components/comunidad/NavComunidad';
import { usePantallaFija } from './seguimiento/use-pantalla-fija';

/**
 * Marco común de chats, reseñas e Instagram. Al cambiar de una a otra Next
 * conserva este layout: la barra y la pantalla fija no se vuelven a dibujar,
 * solo cambia el contenido de cada canal.
 */
export default function ComunidadLayout({ children }: { children: ReactNode }) {
  const { ref, alto } = usePantallaFija<HTMLDivElement>();
  return (
    <div
      ref={ref}
      style={alto ? { height: alto } : undefined}
      className="flex h-[calc(100dvh-61px-var(--barra-inferior))] w-full max-w-full min-w-0 flex-col overflow-hidden bg-fondo p-3 text-tinta sm:p-4 lg:h-dvh"
    >
      <div className="flex shrink-0 items-center justify-between gap-3 pb-3">
        <NavComunidad className="min-w-0" />
        <div id="comunidad-acciones" className="flex shrink-0 items-center gap-3 empty:hidden" />
      </div>
      {children}
    </div>
  );
}
