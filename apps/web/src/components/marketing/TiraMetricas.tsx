import type { Indicador } from '@/lib/marketing-indicadores';

const ESTADO = {
  bien: ['Bien', 'bg-exito-suave text-exito'],
  atencion: ['Atención', 'bg-peligro-suave text-peligro'],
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
      <h2 className="text-titular text-tinta">{titulo}</h2>
      {descripcion && <p className="mt-0.5 text-nota text-tinta-2">{descripcion}</p>}
      <dl className="mt-3 grid grid-cols-2 gap-x-5 gap-y-6 rounded-tarjeta bg-superficie p-5 @3xl:grid-cols-3">
        {metricas.map((m) => (
          <div key={m.clave} className="min-w-0">
            <dt className="flex flex-wrap items-center gap-x-2 gap-y-1 text-nota text-tinta-2">
              {m.etiqueta}
              {m.estado && (
                <span className={`rounded-full px-2 py-0.5 text-nota ${ESTADO[m.estado][1]}`}>
                  {ESTADO[m.estado][0]}
                </span>
              )}
            </dt>
            <dd className="mt-1">
              <span className="text-titulo-hoja [overflow-wrap:anywhere] text-tinta tabular-nums">
                {m.valor}
              </span>
              {m.lectura && <span className="mt-1 block text-nota text-tinta-2">{m.lectura}</span>}
              <span className="mt-1 block text-nota leading-snug text-tinta-2">{m.formula}</span>
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
