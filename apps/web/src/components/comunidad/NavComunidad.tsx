'use client';

import { usePathname } from 'next/navigation';
import Pestanas from '@/components/navegacion/Pestanas';
import { RUTAS_COMUNIDAD, canalDeRuta } from '@/lib/comunidad';
import { usePendientesComunidad } from '@/lib/use-pendientes-comunidad';

/** Las tres bandejas de comunidad como un solo lugar: cada pestaña dice cuánto espera. */
export default function NavComunidad({ className = '' }: { className?: string }) {
  const actual = canalDeRuta(usePathname());
  const { pendientes, disponibles } = usePendientesComunidad();

  return (
    <div className={`min-w-0 print:hidden ${className}`}>
      <Pestanas
        etiqueta="Mensajes y reseñas"
        items={RUTAS_COMUNIDAD.filter((r) => disponibles.includes(r.id)).map((r) => ({
          href: r.href,
          label: r.label,
          corto: r.corto,
          activa: r.id === actual,
          avisos: pendientes[r.id],
          avisosDe: r.pendiente,
          urgente: r.urgente,
        }))}
      />
    </div>
  );
}
