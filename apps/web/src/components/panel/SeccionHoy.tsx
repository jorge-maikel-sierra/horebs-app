import { Tendencia } from '@/components/panel/Tendencia';
import { TARJETA } from '@/components/formulario/estilos';
import { formatPrecio } from '@/lib/formato';

/** Subconjunto del DTO de `GET /informes` que usa el panel. */
export type InformeResumen = {
  resumen: {
    ventas_brutas: number;
    pedidos: number;
    articulos_vendidos: number;
    ticket_promedio: number;
  };
  serie_diaria: { fecha: string; total: number; pedidos: number }[];
};

function Dato({ etiqueta, valor, ayer }: { etiqueta: string; valor: string; ayer?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-nota text-tinta-2">{etiqueta}</dt>
      <dd className="text-titular tabular-nums">{valor}</dd>
      {ayer && <dd className="text-nota text-tinta-2 tabular-nums">Ayer {ayer}</dd>}
    </div>
  );
}

/** Cuánto se ha vendido hoy y cómo va frente a ayer. Solo con el módulo de informes. */
export default function SeccionHoy({
  cargando,
  hoy,
  ayer,
  serie,
}: {
  cargando: boolean;
  hoy: InformeResumen | null;
  ayer: InformeResumen | null;
  serie: number[];
}) {
  if (cargando) return <div aria-hidden="true" className="esqueleto min-h-48 rounded-tarjeta" />;
  if (!hoy) {
    return (
      <p role="alert" className={`${TARJETA} text-apoyo text-peligro`}>
        No se pudieron cargar las ventas de hoy.
      </p>
    );
  }
  const r = hoy.resumen;
  const a = ayer?.resumen;
  return (
    <section aria-labelledby="panel-hoy" className={TARJETA}>
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 id="panel-hoy" className="text-apoyo text-tinta-2">
            Ventas de hoy
          </h2>
          <p className="text-titulo-grande tabular-nums">{formatPrecio(r.ventas_brutas)}</p>
          {a && (
            <p className="text-nota text-tinta-2 tabular-nums">
              Ayer {formatPrecio(a.ventas_brutas)}
            </p>
          )}
        </div>
        <div className="max-w-28 min-w-0 flex-1 text-acento-tinta">
          <Tendencia serie={serie} className="h-10" />
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-linea pt-4">
        <Dato etiqueta="Pedidos" valor={String(r.pedidos)} ayer={a && String(a.pedidos)} />
        <Dato
          etiqueta="Por pedido"
          valor={formatPrecio(r.ticket_promedio)}
          ayer={a && formatPrecio(a.ticket_promedio)}
        />
        <Dato
          etiqueta="Artículos"
          valor={String(r.articulos_vendidos)}
          ayer={a && String(a.articulos_vendidos)}
        />
      </dl>
    </section>
  );
}
