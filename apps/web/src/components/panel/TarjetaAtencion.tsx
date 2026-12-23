import Link from 'next/link';
import type { ReactNode } from 'react';
import Icono from '@/components/tienda/Icono';
import Globo from '@/components/navegacion/Globo';

/** Fila de "Por atender": qué pasa, cuánto hay y a dónde ir a resolverlo. */
export default function TarjetaAtencion({
  icono,
  etiqueta,
  valor,
  detalle,
  href,
  urgente = false,
  cargando = false,
}: {
  icono: ReactNode;
  etiqueta: string;
  valor: number | null;
  detalle: string;
  href: string;
  /** Alguien espera: el número va en rojo. */
  urgente?: boolean;
  cargando?: boolean;
}) {
  return (
    <li>
      <Link
        href={href}
        className="flex min-h-16 items-center gap-3 px-4 py-3 transition-colors hover:bg-relleno sm:px-5"
      >
        <span className="text-tinta-2">{icono}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-titular">{etiqueta}</span>
          <span className="block text-nota text-tinta-2">
            {cargando ? 'Cargando…' : detalle}
          </span>
        </span>
        {!cargando && valor !== null && <Globo n={valor} urgente={urgente} />}
        <span className="text-tinta-2">
          <Icono nombre="flecha" tamano={18} />
        </span>
      </Link>
    </li>
  );
}
