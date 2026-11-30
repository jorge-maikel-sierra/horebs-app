import Link from 'next/link';
import GraficoColumnas from '@/components/informes/GraficoColumnas';
import Panel from '@/components/informes/Panel';
import RankingBarras from '@/components/informes/RankingBarras';
import { TarjetaKpi } from '@/components/informes/TarjetasResumen';
import { IconClienteNuevo, IconClienteRecurrente, IconTicket } from '@/components/informes/iconos';
import { plural, type InformeDto } from '@/components/informes/informes.tipos';
import { formatPrecio } from '@/lib/formato';
import { calcularDelta, etiquetaCorta, etiquetaLarga } from '@/lib/informes-rango';
import { etiquetaOrigen } from '@/lib/origen-venta';

const VS = 'el período anterior';
const TOP_PRODUCTOS = 5;

const ENLACES = [
  { href: '/admin/marketing/meta?vista=clientes', texto: 'Cohortes y recompra' },
  { href: '/admin/marketing/meta?vista=publicos', texto: 'Públicos para anuncios' },
  { href: '/admin/marketing/informes?vista=bots', texto: 'Embudo de los bots' },
];

export default function SeccionAudiencia({ informe, anterior }: { informe: InformeDto; anterior: InformeDto | null }) {
  const c = informe.clientes;
  const a = anterior?.clientes;
  return (
    <div className="mt-5 space-y-4">
      <div className="grid grid-cols-2 gap-3 @2xl:grid-cols-3 @2xl:gap-4">
        <TarjetaKpi
          icono={<IconClienteNuevo />}
          label="Clientes nuevos"
          valor={String(c.nuevos)}
          delta={calcularDelta(c.nuevos, a?.nuevos)}
          vs={VS}
        />
        <TarjetaKpi
          tono="azul"
          icono={<IconClienteRecurrente />}
          label="Clientes recurrentes"
          valor={String(c.recurrentes)}
          delta={calcularDelta(c.recurrentes, a?.recurrentes)}
          vs={VS}
        />
        <TarjetaKpi
          tono="amarillo"
          icono={<IconTicket />}
          label="Ticket promedio"
          valor={formatPrecio(informe.resumen.ticket_promedio)}
          delta={calcularDelta(informe.resumen.ticket_promedio, anterior?.resumen.ticket_promedio)}
          vs={VS}
        />
      </div>
      <div className="grid gap-4 @4xl:grid-cols-2">
        <Panel titulo="De dónde llegaron los pedidos" subtitulo="Ventas por origen registrado">
          <RankingBarras
            tono="naranja"
            vacio="Sin pedidos en este período."
            filas={[...informe.por_origen]
              .sort((x, y) => y.total - x.total)
              .map((o) => ({
                clave: o.clave,
                etiqueta: etiquetaOrigen(o.clave) ?? o.clave,
                valor: o.total,
                detalle: plural(o.pedidos, 'pedido'),
              }))}
          />
        </Panel>
        <Panel titulo="Productos que más venden" subtitulo="Insumo para elegir qué anunciar">
          <RankingBarras
            numerado
            tono="azul"
            vacio="Sin productos vendidos en este período."
            filas={informe.top_productos.slice(0, TOP_PRODUCTOS).map((p) => ({
              clave: p.nombre,
              etiqueta: p.nombre,
              valor: p.total,
              detalle: plural(p.cantidad, 'unidad', 'unidades'),
            }))}
          />
        </Panel>
      </div>
      <Panel titulo="Clientes nuevos por día">
        <GraficoColumnas
          tono="azul"
          enteros
          nombreValor="Clientes nuevos"
          formatoValor={String}
          formatoEje={String}
          puntos={c.serie_diaria_nuevos.map((d) => ({
            clave: d.fecha,
            etiqueta: etiquetaCorta(d.fecha),
            etiquetaLarga: etiquetaLarga(d.fecha),
            valor: d.nuevos,
          }))}
        />
      </Panel>
      <ul className="flex flex-wrap gap-2 print:hidden">
        {ENLACES.map((e) => (
          <li key={e.href}>
            <Link
              href={e.href}
              className="btn-press inline-flex h-11 items-center rounded-xl border border-zinc-300 px-4 text-sm font-semibold text-zinc-800 hover:border-accent-ink dark:border-zinc-700 dark:text-zinc-100"
            >
              {e.texto} →
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
