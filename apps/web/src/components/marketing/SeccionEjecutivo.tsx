import Link from 'next/link';
import type { TableroAds } from '@/components/google-ads/google-ads.tipos';
import { fechaCorta, pesos, veces } from '@/components/google-ads/google-ads.tipos';
import GraficoColumnas from '@/components/informes/GraficoColumnas';
import Panel from '@/components/informes/Panel';
import { TarjetaKpi } from '@/components/informes/TarjetasResumen';
import { GraficoVentasDiarias } from '@/components/informes/secciones/SeccionResumen';
import {
  IconClienteNuevo,
  IconMegafono,
  IconMoneda,
  IconPedidos,
  IconPorcentaje,
  IconTendencia,
} from '@/components/informes/iconos';
import type { InformeDto } from '@/components/informes/informes.tipos';
import { formatPrecio } from '@/lib/formato';
import { calcularDelta, formatoEjePesos } from '@/lib/informes-rango';
import type { Hallazgo, Totales } from '@/lib/marketing-resumen';

const VS = 'el período anterior';
const CHIP: Record<Hallazgo['severidad'], [string, string]> = {
  critica: ['Crítica', 'bg-danger-700 text-white'],
  alta: ['Alta', 'bg-danger-100 text-danger-700 dark:bg-danger-900/50 dark:text-danger-300'],
  media: ['Media', 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'],
  baja: ['Baja', 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'],
};

function delta(actual: number | null, anterior: number | null) {
  return actual === null || anterior === null ? null : calcularDelta(actual, anterior);
}

function repartoInversion(t: Totales): string {
  const p = (v: number | null) => (v === null ? '—' : formatPrecio(v));
  return `Meta ${p(t.porCanal.meta)} · Google ${p(t.porCanal.google)} · Propias ${p(t.porCanal.propias)}`;
}

function Kpis({ informe, totales }: { informe: InformeDto; totales: { actual: Totales; anterior: Totales } }) {
  const { actual: t, anterior: a } = totales;
  return (
    <div className="grid grid-cols-2 gap-3 @2xl:grid-cols-3 @2xl:gap-4">
      <TarjetaKpi
        icono={<IconMoneda />}
        label="Ventas brutas"
        valor={pesos(t.ventas)}
        detalle={`${informe.resumen.pedidos} pedidos`}
        delta={delta(t.ventas, a.ventas)}
        vs={VS}
        serie={informe.serie_diaria.map((d) => d.total)}
      />
      <TarjetaKpi
        tono="azul"
        icono={<IconMegafono />}
        label="Inversión total"
        valor={pesos(t.inversion)}
        detalle={repartoInversion(t)}
      />
      <TarjetaKpi
        tono="verde"
        icono={<IconTendencia />}
        label="Ventas ÷ inversión"
        valor={veces(t.retorno)}
        detalle="Todas las ventas, no solo las atribuidas"
        delta={delta(t.retorno, a.retorno)}
        vs={VS}
      />
      <TarjetaKpi
        tono="amarillo"
        icono={<IconPorcentaje />}
        label="Inversión sobre ventas"
        valor={t.pesoInversion === null ? '—' : `${t.pesoInversion.toLocaleString('es-CO', { maximumFractionDigits: 1 })}%`}
        detalle="Peso de la publicidad en las ventas"
        delta={delta(t.pesoInversion, a.pesoInversion)}
        vs={VS}
        sentido="menos_es_mejor"
      />
      <TarjetaKpi
        tono="azul"
        icono={<IconPedidos />}
        label="Inversión por pedido"
        valor={pesos(t.costoPorPedido)}
        detalle="Inversión ÷ todos los pedidos"
        delta={delta(t.costoPorPedido, a.costoPorPedido)}
        vs={VS}
        sentido="menos_es_mejor"
      />
      <TarjetaKpi
        tono="naranja"
        icono={<IconClienteNuevo />}
        label="Inversión por cliente nuevo"
        valor={pesos(t.costoPorClienteNuevo)}
        detalle={`${informe.clientes.nuevos} clientes nuevos`}
        delta={delta(t.costoPorClienteNuevo, a.costoPorClienteNuevo)}
        vs={VS}
        sentido="menos_es_mejor"
      />
    </div>
  );
}

function Acciones({ hallazgos }: { hallazgos: Hallazgo[] }) {
  return (
    <Panel titulo="Qué atender" subtitulo="Ordenado por urgencia">
      {hallazgos.length === 0 ? (
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Nada pide acción con los datos de este período.</p>
      ) : (
        <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {hallazgos.map((h) => (
            <li key={h.clave} className="flex flex-wrap items-start gap-x-3 gap-y-1 py-3 first:pt-0 last:pb-0">
              <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${CHIP[h.severidad][1]}`}>
                {CHIP[h.severidad][0]}
              </span>
              <div className="min-w-0 flex-1 basis-60">
                <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">{h.titulo}</p>
                <p className="text-sm [overflow-wrap:anywhere] text-zinc-600 dark:text-zinc-400">{h.detalle}</p>
              </div>
              <Link href={h.href} className="shrink-0 text-sm font-semibold text-accent-ink hover:underline print:hidden">
                {h.accion} →
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export default function SeccionEjecutivo({
  informe,
  google,
  totales,
  hallazgos,
}: {
  informe: InformeDto;
  google: TableroAds | null;
  totales: { actual: Totales; anterior: Totales };
  hallazgos: Hallazgo[];
}) {
  return (
    <div className="mt-5 space-y-4">
      <Kpis informe={informe} totales={totales} />
      <div className="grid gap-4 @4xl:grid-cols-2">
        <Panel titulo="Ventas por día" subtitulo="Todos los canales">
          <GraficoVentasDiarias datos={informe.serie_diaria} />
        </Panel>
        <Panel titulo="Gasto en Google por día" subtitulo="Meta todavía no entrega su gasto por día">
          <GraficoColumnas
            tono="azul"
            nombreValor="Gasto"
            formatoValor={formatPrecio}
            formatoEje={formatoEjePesos}
            puntos={(google?.serie ?? []).map((p) => ({
              clave: p.fecha,
              etiqueta: fechaCorta(p.fecha),
              etiquetaLarga: fechaCorta(p.fecha),
              valor: p.gasto,
              detalle: `${p.clics} clics`,
            }))}
          />
        </Panel>
      </div>
      <Acciones hallazgos={hallazgos} />
    </div>
  );
}
