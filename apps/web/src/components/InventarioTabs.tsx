'use client';

import { usePathname } from 'next/navigation';
import Pestanas from '@/components/navegacion/Pestanas';

const TABS = [
  { href: '/admin/inventario', label: 'Insumos' },
  { href: '/admin/inventario/compras', label: 'Compras' },
  { href: '/admin/inventario/recetas', label: 'Recetas' },
  { href: '/admin/inventario/movimientos', label: 'Movimientos' },
  { href: '/admin/inventario/reportes', label: 'Reportes' },
];

export default function InventarioTabs() {
  const pathname = usePathname();
  return (
    <Pestanas
      etiqueta="Secciones de inventario"
      items={TABS.map((t) => ({ ...t, activa: pathname === t.href }))}
    />
  );
}
