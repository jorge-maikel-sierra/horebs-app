import type { ReactNode } from 'react';
import InventarioTabs from '@/components/InventarioTabs';
import EncabezadoPagina from '@/components/panel/EncabezadoPagina';

/** Título, acción principal y las cinco secciones de Inventario. */
export default function EncabezadoInventario({
  descripcion,
  accion,
}: {
  descripcion: string;
  accion?: ReactNode;
}) {
  return (
    <div className="space-y-4">
      <EncabezadoPagina titulo="Inventario" detalle={descripcion} accion={accion} />
      <InventarioTabs />
    </div>
  );
}
