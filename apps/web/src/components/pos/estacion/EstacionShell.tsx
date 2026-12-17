'use client';

import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import Link from 'next/link';
import type { TurnoDto } from '@/lib/pos/turno';

function formatoHora(): string {
  return new Intl.DateTimeFormat('es-CO', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'America/Bogota' }).format(new Date());
}

function Hora() {
  const [hora, setHora] = useState(() => formatoHora());
  useEffect(() => {
    const t = setInterval(() => setHora(formatoHora()), 30_000);
    return () => clearInterval(t);
  }, []);
  return <span className="hidden text-apoyo text-tinta-2 tabular-nums lg:inline">{hora}</span>;
}

function suscribirConexion(cb: () => void) {
  window.addEventListener('online', cb);
  window.addEventListener('offline', cb);
  return () => {
    window.removeEventListener('online', cb);
    window.removeEventListener('offline', cb);
  };
}

function useConexion(): boolean {
  return useSyncExternalStore(suscribirConexion, () => navigator.onLine, () => true);
}

/**
 * Marco del punto de venta. El menú y la barra de arriba los pone el panel;
 * aquí solo va lo que cambia una venta: caja cerrada o sin conexión.
 */
export default function EstacionShell({
  titulo,
  turno,
  embebido = false,
  children,
}: {
  titulo: string;
  turno: TurnoDto | null;
  embebido?: boolean;
  children: ReactNode;
}) {
  const enLinea = useConexion();
  // En teléfono, con todo en orden, el espacio es para los productos.
  const enOrden = enLinea && turno !== null;

  const marco = (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <header
        className={`h-14 shrink-0 items-center justify-between gap-3 px-4 lg:flex ${enOrden ? 'hidden' : 'flex'}`}
      >
        <h1 className="truncate text-titulo-hoja max-lg:sr-only">{titulo}</h1>
        <div className="flex shrink-0 items-center gap-3">
          {!enLinea && (
            <span role="status" className="rounded-full bg-peligro-suave px-3 py-1 text-nota text-peligro">
              Sin conexión
            </span>
          )}
          <Hora />
          <Link
            href="/admin/pos/caja"
            className={`presionable inline-flex min-h-11 items-center rounded-control px-4 text-apoyo font-semibold ${turno ? 'bg-exito-suave text-exito' : 'bg-aviso-suave text-aviso'}`}
          >
            {turno ? 'Caja abierta' : 'Caja cerrada'}
          </Link>
        </div>
      </header>
      <div className="relative min-h-0 flex-1">
        <div className="absolute inset-0 flex flex-col">{children}</div>
      </div>
    </div>
  );

  if (embebido) return marco;
  // Demostración: vive fuera del panel y trae su propio marco.
  return (
    <div data-panel data-sin-barra className="fixed inset-0 z-40 flex bg-fondo font-sistema text-tinta">
      {marco}
    </div>
  );
}
