import NumeroAnimado from '@/components/informes/NumeroAnimado';
import { DeltaPill } from '@/components/informes/TarjetasResumen';
import { formatPrecio } from '@/lib/formato';
import { calcularDelta } from '@/lib/informes-rango';
import { pesosO, porcentajeO, vecesO } from '@/lib/marketing-formato';
import type { Totales } from '@/lib/marketing-resumen';

const VS = 'el período anterior';

function delta(actual: number | null, anterior: number | null) {
  return actual === null || anterior === null ? null : calcularDelta(actual, anterior);
}

/** La barra compara contra el período anterior: no hay metas definidas. */
function BarraContraAnterior({ actual, anterior }: { actual: number; anterior: number }) {
  const tope = Math.max(actual, anterior, 1) * 1.08;
  const marca = (anterior / tope) * 100;
  return (
    <div className="mt-8">
      <div className="relative">
        <div className="h-2.5 overflow-hidden rounded-full bg-zinc-900/8 dark:bg-white/10">
          <div
            className="btn-gradient h-full origin-left rounded-full transition-[width] duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] starting:scale-x-0 motion-reduce:transition-none"
            style={{ width: `${(actual / tope) * 100}%` }}
          />
        </div>
        {anterior > 0 && (
          <span className="absolute -top-1.5 h-5 w-0.5 rounded-full bg-zinc-950 dark:bg-white" style={{ left: `${marca}%` }}>
            <span
              className="absolute bottom-full mb-1.5 rounded-full bg-zinc-950 px-2.5 py-1 text-[11px] font-bold whitespace-nowrap text-white tabular-nums dark:bg-white dark:text-zinc-950"
              style={{ transform: `translateX(-${marca}%)` }}
            >
              Anterior {formatPrecio(anterior)}
            </span>
          </span>
        )}
      </div>
    </div>
  );
}

export default function HeroPeriodo({
  totales,
  pedidos,
}: {
  totales: { actual: Totales; anterior: Totales };
  pedidos: number;
}) {
  const { actual: t, anterior: a } = totales;
  const fichas = [
    { etiqueta: 'Inversión total', valor: pesosO(t.inversion), nota: `${porcentajeO(t.pesoInversion)} de las ventas` },
    { etiqueta: 'Ventas ÷ inversión', valor: vecesO(t.retorno), nota: `Antes ${vecesO(a.retorno)}` },
    { etiqueta: 'Inversión por pedido', valor: pesosO(t.costoPorPedido), nota: `${pedidos} pedidos` },
  ];
  return (
    <section className="vidrio @container rounded-3xl border border-zinc-200 p-5 sm:p-6 dark:border-zinc-800">
      <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">Ventas brutas del período</p>
      <h2 className="mt-1 text-xl font-semibold tracking-tight text-zinc-900 sm:text-2xl dark:text-zinc-50">
        Lo que vendió <span className="text-accent-ink">la casa</span>
      </h2>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <p className="text-5xl font-medium tracking-tight text-zinc-950 tabular-nums @xl:text-6xl dark:text-white">
          {t.ventas === null ? '—' : <NumeroAnimado valor={t.ventas} formato={formatPrecio} />}
        </p>
        <DeltaPill delta={delta(t.ventas, a.ventas)} vs={VS} />
      </div>
      {t.ventas !== null && <BarraContraAnterior actual={t.ventas} anterior={a.ventas ?? 0} />}
      <dl className="mt-5 grid gap-2.5 @lg:grid-cols-3">
        {fichas.map((f) => (
          <div key={f.etiqueta} className="rounded-2xl bg-white/80 px-4 py-3 dark:bg-white/5">
            <dt className="text-xs text-zinc-600 dark:text-zinc-400">{f.etiqueta}</dt>
            <dd className="text-xl font-bold text-zinc-950 tabular-nums dark:text-white">{f.valor}</dd>
            <dd className="text-xs text-zinc-500 dark:text-zinc-400">{f.nota}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
