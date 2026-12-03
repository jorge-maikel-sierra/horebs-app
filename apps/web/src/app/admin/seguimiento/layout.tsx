import type { Viewport } from 'next';
import type { ReactNode } from 'react';

// La pantalla de chats se usa como una app: sin zoom al pellizcar ni al
// enfocar el cuadro de escribir (el dueño lo pidió el 3 dic 2026).
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  // En Android el teclado achica la página en vez de taparla.
  interactiveWidget: 'resizes-content',
};

export default function SeguimientoLayout({
  children,
}: {
  children: ReactNode;
}) {
  return children;
}
