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

/**
 * Menú de Inventario: queda fijo debajo de la barra del teléfono mientras la
 * página baja, y las cinco secciones caben en el ancho sin desplazarse hacia
 * los lados. Debe ser hijo directo del contenedor de la página para que el
 * `sticky` tenga recorrido.
 */
export default function InventarioTabs() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Secciones de inventario"
      className="sticky top-[61px] z-10 -mx-4 mt-3 flex border-b border-[color:var(--pos-borde)] bg-[color:var(--pos-fondo)] sm:-mx-6 sm:px-6 lg:top-0 lg:-mx-8 lg:px-8"
    >
      {TABS.map((tab) => {
        const activo = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={activo ? 'page' : undefined}
            className={`-mb-px min-w-0 flex-1 truncate border-b-2 px-0.5 py-3 text-center text-xs font-semibold transition-colors sm:flex-none sm:px-4 sm:text-sm ${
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
