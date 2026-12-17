'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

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
    <nav
      aria-label="Secciones de inventario"
      className="-mx-4 mt-4 flex gap-1 overflow-x-auto border-b border-[color:var(--pos-borde)] px-4 sm:mx-0 sm:px-0"
    >
      {TABS.map((tab) => {
        const activo = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={activo ? 'page' : undefined}
            className={`-mb-px shrink-0 border-b-2 px-3 py-2.5 text-sm font-semibold transition-colors ${
              activo
                ? 'border-[color:var(--pos-primario)] text-[color:var(--pos-texto)]'
                : 'border-transparent text-[color:var(--pos-secundario)] hover:text-[color:var(--pos-texto)]'
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
