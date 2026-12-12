import Link from 'next/link';
import { formatHora, formatPrecio } from '@/lib/formato';
import { IconReloj } from './iconos';

/** Estado del turno de caja: abierto (con lo vendido) o sin abrir. Toda la tarjeta lleva al POS. */
export default function TarjetaTurno({
  cargando,
  fallo,
  abiertoEn,
  totalVentas,
}: {
  cargando: boolean;
  fallo: boolean;
  abiertoEn: string | null;
  totalVentas: number;
}) {
  const abierto = abiertoEn !== null;
  return (
    <Link
      href="/admin/pos"
      className="group flex min-w-0 flex-col justify-between gap-1 rounded-xl border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] px-3 py-2.5 outline-none transition-colors hover:bg-[color:var(--pos-suave)] focus-visible:ring-2 focus-visible:ring-brand-orange/60"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-[color:var(--pos-secundario)] uppercase">
          <span className="text-accent-ink"><IconReloj /></span>
          Turno
        </p>
        {!cargando && !fallo && (
          <span
            className={`inline-flex items-center gap-1 text-[11px] font-bold ${
              abierto ? 'text-green-700 dark:text-green-400' : 'text-[color:var(--pos-secundario)]'
            }`}
          >
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 rounded-full ${
                abierto ? 'bg-green-600 dark:bg-green-400' : 'border border-zinc-500'
              }`}
            />
            {abierto ? 'Abierto' : 'Cerrado'}
          </span>
        )}
      </div>
      <p className="[overflow-wrap:anywhere] text-xl leading-tight font-extrabold tabular-nums text-[color:var(--pos-texto)]">
        {cargando ? '…' : fallo ? 'Sin datos' : abierto ? formatPrecio(totalVentas) : 'Sin turno'}
      </p>
      <p className="truncate text-xs text-[color:var(--pos-secundario)]">
        {cargando
          ? 'Cargando…'
          : fallo
            ? 'No se pudo cargar el turno'
            : abierto
              ? `Desde las ${formatHora(abiertoEn)} · ir al POS`
              : 'Sin turno abierto · abrir turno'}
      </p>
    </Link>
  );
}
