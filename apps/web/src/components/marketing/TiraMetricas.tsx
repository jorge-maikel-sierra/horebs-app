import type { Indicador } from '@/lib/marketing-indicadores';

const ESTADO = {
  bien: ['✓ Bien', 'bg-success-100 text-success-700 dark:bg-success-900/50 dark:text-success-400'],
  atencion: ['! Atención', 'bg-danger-100 text-danger-700 dark:bg-danger-900/50 dark:text-danger-300'],
} as const;

/**
 * Rejilla densa de métricas con su fórmula a la vista. El estado va con
 * texto además del color, y solo existe donde hay un punto de equilibrio.
 */
export default function TiraMetricas({
  titulo,
  descripcion,
  metricas,
}: {
  titulo: string;
  descripcion?: string;
  metricas: Indicador[];
}) {
  return (
    <section className="@container min-w-0">
      <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-50">{titulo}</h2>
      {descripcion && <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{descripcion}</p>}
      <dl className="mt-3 grid grid-cols-2 gap-3 @3xl:grid-cols-3">
        {metricas.map((m) => (
          <div key={m.clave} className="vidrio flex min-w-0 flex-col rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800">
            <dt className="flex flex-wrap items-center justify-between gap-1 text-xs font-semibold text-zinc-600 dark:text-zinc-400">
              {m.etiqueta}
              {m.estado && (
                <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${ESTADO[m.estado][1]}`}>
                  {ESTADO[m.estado][0]}
                </span>
              )}
            </dt>
            <dd className="mt-1">
              <span className="text-xl font-extrabold tracking-tight [overflow-wrap:anywhere] text-zinc-900 tabular-nums dark:text-zinc-50">
                {m.valor}
              </span>
              {m.lectura && <span className="mt-1 block text-xs text-zinc-600 dark:text-zinc-300">{m.lectura}</span>}
              <span className="mt-1 block text-[11px] leading-snug text-zinc-500 dark:text-zinc-500">{m.formula}</span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
