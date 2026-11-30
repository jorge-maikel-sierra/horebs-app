import Link from 'next/link';
import GraficoColumnas from '@/components/informes/GraficoColumnas';
import CicloDeVida from '@/components/marketing/CicloDeVida';
import { Cargando, HuecoMetricas, HuecoPaneles } from '@/components/marketing/Esqueletos';
import Panel from '@/components/informes/Panel';
import RankingBarras from '@/components/informes/RankingBarras';
import { plural, type InformeDto } from '@/components/informes/informes.tipos';
import { etiquetaCorta, etiquetaLarga } from '@/lib/informes-rango';
import type { CicloVidaDto } from '@/lib/marketing-metricas.tipos';
import { etiquetaOrigen } from '@/lib/origen-venta';

const TOP_PRODUCTOS = 5;

const ENLACES = [
  { href: '/admin/marketing/meta?vista=clientes', texto: 'Cohortes y recompra' },
  { href: '/admin/marketing/meta?vista=publicos', texto: 'Públicos para anuncios' },
  { href: '/admin/marketing/informes?vista=bots', texto: 'Embudo de los bots' },
];

export default function SeccionAudiencia({
  informe,
  ciclo,
  calculando,
}: {
  informe: InformeDto;
  ciclo: CicloVidaDto | null;
  calculando: boolean;
}) {
  const c = informe.clientes;
  return (
    <div className="mt-5 space-y-4">
      {calculando && (
        <Cargando texto="Calculando el ciclo de vida de los clientes">
          <div className="space-y-4">
            <HuecoMetricas />
            <HuecoPaneles alto="h-64" />
          </div>
        </Cargando>
      )}
      {ciclo && <CicloDeVida ciclo={ciclo} />}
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
      <Panel titulo="Clientes nuevos por día" subtitulo="Según el informe de ventas (todos los teléfonos)">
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
