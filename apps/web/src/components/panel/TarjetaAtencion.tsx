import Link from 'next/link';
import type { ReactNode } from 'react';
import { IconFlechaDerecha } from './iconos';

/**
 * Fila compacta de "atención requerida": el estado va siempre en texto
 * ("Pendiente" / "Al día") además del color.
 */
export default function TarjetaAtencion({
  icono,
  etiqueta,
  valor,
  detalle,
  href,
  urgente,
  cargando = false,
}: {
  icono: ReactNode;
  etiqueta: string;
  valor: number | null;
  detalle: string;
  href: string;
  urgente: boolean;
  cargando?: boolean;
}) {
  const borde = cargando
    ? 'border-l-zinc-300 dark:border-l-zinc-700'
    : urgente
      ? 'border-l-amber-500'
      : 'border-l-green-500';
  return (
    <Link
      href={href}
      className={`group flex min-w-0 items-center gap-3 rounded-xl border border-l-4 border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] px-3 py-2.5 outline-none transition-colors hover:bg-[color:var(--pos-suave)] focus-visible:ring-2 focus-visible:ring-brand-orange/60 ${borde}`}
    >
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
          urgente
            ? 'bg-amber-100 text-amber-700 dark:bg-amber-400/15 dark:text-amber-400'
            : 'bg-brand-orange/15 text-accent-ink'
        }`}
      >
        {icono}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold text-[color:var(--pos-texto)]">{etiqueta}</p>
        <p className="truncate text-xs text-[color:var(--pos-secundario)]">
          {cargando ? 'Cargando…' : detalle}
        </p>
      </div>
      <div className="text-right">
        <p className="text-2xl leading-none font-extrabold tabular-nums text-[color:var(--pos-texto)]">
          {cargando ? (
            <span aria-hidden="true" className="skeleton inline-block h-[1em] w-8 rounded-md align-top" />
          ) : (
            (valor ?? '—')
          )}
        </p>
        {!cargando && (
          <p
            className={`mt-1 text-[11px] leading-none font-bold ${
              urgente
                ? 'text-amber-700 dark:text-amber-400'
                : 'text-green-700 dark:text-green-400'
            }`}
          >
            {urgente ? 'Pendiente' : 'Al día'}
          </p>
        )}
      </div>
      <span className="text-accent-ink transition-transform group-hover:translate-x-0.5">
        <IconFlechaDerecha />
      </span>
    </Link>
  );
}
