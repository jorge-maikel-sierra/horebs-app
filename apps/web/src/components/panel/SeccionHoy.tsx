import { IconPedidos } from '@/components/admin-iconos';
import { formatPrecio } from '@/lib/formato';
import EtiquetaPanel from './EtiquetaPanel';
import KpiCompacto from './KpiCompacto';
import { IconArticulos, IconMoneda, IconTicket } from './iconos';
import TarjetaTurno from './TarjetaTurno';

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

export type EstadoTurno = {
  cargando: boolean;
  fallo: boolean;
  abiertoEn: string | null;
  totalVentas: number;
};

/**
 * Bloque "Hoy" del panel: ventas del día con sus KPI (solo con informes) y
 * el estado del turno de caja (solo con el punto de venta).
 */
export default function SeccionHoy({
  verInformes,
  verCaja,
  cargandoHoy,
  informeHoy,
  informeAyer,
  informe7,
  turno,
}: {
  verInformes: boolean;
  verCaja: boolean;
  cargandoHoy: boolean;
  informeHoy: InformeResumen | null;
  informeAyer: InformeResumen | null;
  informe7: InformeResumen | null;
  turno: EstadoTurno;
}) {
  const serie7 = informe7?.serie_diaria ?? [];
  return (
    <section
      aria-labelledby="panel-hoy"
      className="animate-fade-up delay-2"
    >
      <EtiquetaPanel id="panel-hoy">Hoy</EtiquetaPanel>
      {verInformes ? (
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <div className="col-span-2">
            {cargandoHoy ? (
              <div className="skeleton h-full min-h-24 w-full rounded-xl" />
            ) : informeHoy ? (
              <KpiCompacto
                destacado
                icono={<IconMoneda />}
                etiqueta="Ventas brutas de hoy"
                valor={formatPrecio(informeHoy.resumen.ventas_brutas)}
                detalle={
                  informeAyer
                    ? `Ayer: ${formatPrecio(informeAyer.resumen.ventas_brutas)}`
                    : undefined
                }
                serie={serie7.map((d) => d.total)}
              />
            ) : (
              <p
                role="alert"
                className="flex h-full min-h-24 items-center justify-center rounded-xl border border-[color:var(--pos-borde)] p-4 text-center text-sm text-red-600 dark:text-red-400"
              >
                No se pudieron cargar las ventas de hoy.
              </p>
            )}
          </div>

          {/* Reserva el lugar de las KPI mientras cargan: sin esto la
              tarjeta del turno salta de casilla al llegar los datos. */}
          {cargandoHoy &&
            Array.from({ length: verCaja ? 3 : 4 }, (_, i) => (
              <div key={i} aria-hidden="true" className="skeleton min-h-24 rounded-xl" />
            ))}
          {informeHoy && (
            <>
              <KpiCompacto
                icono={<IconPedidos tamano={16} />}
                etiqueta="Pedidos"
                valor={String(informeHoy.resumen.pedidos)}
                detalle={informeAyer ? `Ayer: ${informeAyer.resumen.pedidos}` : undefined}
              />
              <KpiCompacto
                icono={<IconTicket />}
                etiqueta="Ticket promedio"
                valor={formatPrecio(informeHoy.resumen.ticket_promedio)}
                detalle={
                  informeAyer
                    ? `Ayer: ${formatPrecio(informeAyer.resumen.ticket_promedio)}`
                    : undefined
                }
              />
              <KpiCompacto
                icono={<IconArticulos />}
                etiqueta="Artículos"
                valor={String(informeHoy.resumen.articulos_vendidos)}
                detalle={
                  informeAyer ? `Ayer: ${informeAyer.resumen.articulos_vendidos}` : undefined
                }
              />
            </>
          )}
          {verCaja ? (
            <TarjetaTurno
              cargando={turno.cargando}
              fallo={turno.fallo}
              abiertoEn={turno.abiertoEn}
              totalVentas={turno.totalVentas}
            />
          ) : (
            informeHoy && (
              <KpiCompacto
                icono={<IconMoneda />}
                etiqueta="Ventas 7 días"
                valor={formatPrecio(informe7?.resumen.ventas_brutas ?? 0)}
                detalle={`${informe7?.resumen.pedidos ?? 0} pedidos`}
              />
            )
          )}
        </div>
      ) : (
        <div className="mt-2 max-w-sm">
          <TarjetaTurno
            cargando={turno.cargando}
            fallo={turno.fallo}
            abiertoEn={turno.abiertoEn}
            totalVentas={turno.totalVentas}
          />
        </div>
      )}
    </section>
  );
}
