'use client';

import { useState, type ReactNode } from 'react';
import { formatPrecio } from '@/lib/formato';
import Icono from '@/components/tienda/Icono';

/** Teléfono: el pedido vive en un cajón y el total queda siempre a un toque. */
export default function MovilCarrito({ total, cantidad, children }: { total: number; cantidad: number; children: ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <div className="md:hidden">
      {cantidad > 0 && !abierto && (
        <button
          type="button"
          onClick={() => setAbierto(true)}
          className="presionable fixed inset-x-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-30 flex min-h-14 items-center justify-between rounded-control bg-accion px-5 text-titular text-sobre-accion shadow-flota"
        >
          <span>
            Ver pedido · {cantidad} {cantidad === 1 ? 'producto' : 'productos'}
          </span>
          <span className="tabular-nums">{formatPrecio(total)}</span>
        </button>
      )}
      {abierto && (
        <div role="dialog" aria-modal="true" aria-label="Pedido activo" className="fixed inset-0 z-50 flex flex-col bg-superficie">
          <button type="button" onClick={() => setAbierto(false)} className="flex min-h-[61px] items-center gap-2 px-4 text-titular">
            <Icono nombre="atras" tamano={22} /> Seguir agregando
          </button>
          <div className="relative min-h-0 flex-1"><div className="absolute inset-0">{children}</div></div>
        </div>
      )}
    </div>
  );
}
