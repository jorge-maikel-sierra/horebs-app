import Link from 'next/link';
import type { InformeDia } from '@/components/informes/informes.tipos';
import { porcentajeO } from '@/lib/marketing-formato';
import type { RecompraDto } from '@/lib/marketing-metricas.tipos';
import type { Hallazgo } from '@/lib/marketing-resumen';

const DIA = new Intl.DateTimeFormat('es-CO', { weekday: 'short', timeZone: 'UTC' });
const DIAS_TIRA = 7;
const PUNTO: Record<Hallazgo['severidad'], [string, string]> = {
  critica: ['Crítica', 'bg-danger-700'],
  alta: ['Alta', 'bg-danger-500'],
  media: ['Media', 'bg-amber-500'],
  baja: ['Baja', 'bg-zinc-400'],
};

function Semana({ serie }: { serie: InformeDia[] }) {
  // Con rangos largos la serie viene por mes y no hay tira de días.
  const dias = serie.filter((d) => d.fecha.length === 10).slice(-DIAS_TIRA);
  if (dias.length === 0) return null;
  return (
    <ol className="mt-4 grid grid-cols-7 gap-1.5">
      {dias.map((d, i) => {
        const hoy = i === dias.length - 1;
        return (
          <li
            key={d.fecha}
            className={`flex flex-col items-center rounded-2xl py-2 ${hoy ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950' : 'bg-white/80 text-zinc-900 dark:bg-white/5 dark:text-zinc-100'}`}
          >
            <span className="text-[11px] capitalize opacity-75">{DIA.format(new Date(`${d.fecha}T00:00:00Z`)).replace('.', '')}</span>
            <span className="text-base font-bold tabular-nums">{Number(d.fecha.slice(8))}</span>
            <span className="text-[11px] tabular-nums opacity-75">
              {d.pedidos}
              <span className="sr-only"> pedidos</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Anillo({ r }: { r: RecompraDto }) {
  return (
    <li className="flex flex-col items-center gap-1">
      <svg viewBox="0 0 36 36" className="h-16 w-16 -rotate-90" aria-hidden="true">
        <circle cx="18" cy="18" r="15" fill="none" strokeWidth="4" className="stroke-zinc-900/10 dark:stroke-white/12" />
        <circle cx="18" cy="18" r="15" fill="none" strokeWidth="4" strokeLinecap="round" pathLength="100" strokeDasharray={`${r.pct ?? 0} 100`} className="stroke-accent-ink" />
      </svg>
      <span className="text-sm font-bold text-zinc-900 tabular-nums dark:text-zinc-50">{porcentajeO(r.pct)}</span>
      <span className="text-[11px] text-zinc-600 dark:text-zinc-400">{r.dias} días</span>
    </li>
  );
}

/** Columna lateral: los últimos días, lo que pide acción y la recompra. */
export default function Agenda({
  serie,
  hallazgos,
  recompra,
  calculando,
}: {
  serie: InformeDia[];
  hallazgos: Hallazgo[];
  recompra: RecompraDto[] | null;
  calculando: boolean;
}) {
  return (
    <section className="vidrio flex h-full flex-col rounded-3xl border border-zinc-200 p-5 dark:border-zinc-800">
      <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-50">Qué atender</h2>
      <p className="text-xs text-zinc-600 dark:text-zinc-400">Últimos días y pendientes por urgencia</p>
      <Semana serie={serie} />
      {hallazgos.length === 0 ? (
        <p className="mt-4 text-sm text-zinc-600 dark:text-zinc-400">Nada pide acción con los datos de este período.</p>
      ) : (
        <ul className="mt-4 space-y-2">
          {hallazgos.map((h) => (
            <li key={h.clave}>
              <Link href={h.href} className="flex gap-3 rounded-2xl bg-white/80 p-3 transition-colors hover:bg-white dark:bg-white/5 dark:hover:bg-white/10">
                <span aria-hidden="true" className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${PUNTO[h.severidad][1]}`} />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-zinc-900 dark:text-zinc-50">{h.titulo}</span>
                  <span className="block text-xs [overflow-wrap:anywhere] text-zinc-600 dark:text-zinc-400">{h.detalle}</span>
                  <span className="mt-1 block text-xs font-semibold text-accent-ink">
                    {PUNTO[h.severidad][0]} · {h.accion} →
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {calculando && (
        <div className="mt-auto pt-5" aria-hidden="true">
          <div className="skeleton h-4 w-40 rounded-full!" />
          <div className="mt-3 grid grid-cols-3 justify-items-center">
            {[30, 60, 90].map((d) => (
              <div key={d} className="skeleton h-16 w-16 rounded-full!" />
            ))}
          </div>
        </div>
      )}
      {recompra && (
        <div className="mt-auto pt-5">
          <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">Clientes nuevos que vuelven</h3>
          <ul className="mt-3 grid grid-cols-3">
            {recompra.map((r) => (
              <Anillo key={r.dias} r={r} />
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
