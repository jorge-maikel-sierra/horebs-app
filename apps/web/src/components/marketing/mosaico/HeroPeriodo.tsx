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
        <div className="h-2.5 overflow-hidden rounded-full bg-relleno">
          <div
            className="bg-accion h-full origin-left rounded-full transition-[width] duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] starting:scale-x-0 motion-reduce:transition-none"
            style={{ width: `${(actual / tope) * 100}%` }}
          />
        </div>
        {anterior > 0 && (
          <span className="absolute -top-1.5 h-5 w-0.5 rounded-full bg-tinta" style={{ left: `${marca}%` }}>
            <span
              className="absolute bottom-full mb-1.5 rounded-full bg-tinta px-2.5 py-1 text-nota font-semibold whitespace-nowrap text-superficie tabular-nums"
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
    <section className="bg-superficie @container rounded-tarjeta p-5 sm:p-6">
      <h2 className="text-apoyo text-tinta-2">Ventas brutas</h2>
      <div className="mt-1 flex flex-wrap items-center gap-3">
        <p className="text-titulo-grande tabular-nums sm:text-[2.75rem] sm:leading-tight">
          {t.ventas === null ? '—' : <NumeroAnimado valor={t.ventas} formato={formatPrecio} />}
        </p>
        <DeltaPill delta={delta(t.ventas, a.ventas)} vs={VS} />
      </div>
      {t.ventas !== null && <BarraContraAnterior actual={t.ventas} anterior={a.ventas ?? 0} />}
      <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-4 @lg:grid-cols-3">
        {fichas.map((f) => (
          <div key={f.etiqueta}>
            <dt className="text-nota text-tinta-2">{f.etiqueta}</dt>
            <dd className="text-titulo-hoja text-tinta tabular-nums">{f.valor}</dd>
            <dd className="text-nota text-tinta-2">{f.nota}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
