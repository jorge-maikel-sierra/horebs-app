'use client';

import { usePathname } from 'next/navigation';
import Pestanas from '@/components/navegacion/Pestanas';
import { RUTAS_MARKETING, indiceRuta, tiposTransicion } from '@/lib/marketing-rutas';

/**
 * Secciones de Marketing. No es fija a propósito: cada sección ya tiene su
 * barra de pestañas y período pegada arriba, y dos barras fijas se pisan.
 * Los informes de ventas cuelgan de la misma ruta pero son otro destino del
 * menú: ahí no se muestra.
 */
export default function NavMarketing() {
  const pathname = usePathname();
  const actual = indiceRuta(pathname);
  if (actual === -1) return null;

  return (
    <div
      style={{ viewTransitionName: 'nav-marketing' }}
      className="px-4 pt-2 sm:px-6 sm:pt-4 lg:px-8 lg:pt-6 print:hidden"
    >
      <Pestanas
        etiqueta="Secciones de marketing"
        items={RUTAS_MARKETING.map((r, i) => ({
          ...r,
          activa: i === actual,
          transiciones: tiposTransicion(pathname, r.href),
        }))}
      />
    </div>
  );
}
