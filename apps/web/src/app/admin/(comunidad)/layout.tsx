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
      className="flex h-[calc(100dvh-4rem)] min-w-0 flex-col overflow-hidden bg-[color:var(--pos-fondo)] p-3 text-[color:var(--pos-texto)] sm:p-4 lg:h-dvh"
    >
      <NavComunidad className="w-full pb-3 sm:w-auto" />
      {children}
    </div>
  );
}
