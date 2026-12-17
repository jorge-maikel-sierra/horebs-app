import type { ReactNode } from 'react';
import InventarioTabs from '@/components/InventarioTabs';

/**
 * Título (solo en pantallas grandes: en teléfono ya está en la barra),
 * acción principal y el menú fijo de Inventario. Fragmento a propósito: el
 * menú tiene que quedar como hijo directo de la página.
 */
export default function EncabezadoInventario({
  descripcion,
  accion,
}: {
  descripcion: string;
  accion?: ReactNode;
}) {
  return (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="sr-only text-2xl font-bold sm:not-sr-only">Inventario</h1>
          <p className="hidden text-sm text-[color:var(--pos-secundario)] sm:block">{descripcion}</p>
        </div>
        {accion && <div className="ml-auto shrink-0">{accion}</div>}
      </div>
      <InventarioTabs />
    </>
  );
}
