import type { TableroAds } from '@/components/google-ads/google-ads.tipos';
import { fechaCorta } from '@/components/google-ads/google-ads.tipos';
import GraficoColumnas from '@/components/informes/GraficoColumnas';
import Panel from '@/components/informes/Panel';
import { GraficoVentasDiarias } from '@/components/informes/secciones/SeccionResumen';
import type { InformeDto } from '@/components/informes/informes.tipos';
import TiraMetricas from '@/components/marketing/TiraMetricas';
import { HuecoMetricas, HuecoNegocio } from '@/components/marketing/Esqueletos';
import Agenda from '@/components/marketing/mosaico/Agenda';
import BarrasPildora from '@/components/marketing/mosaico/BarrasPildora';
import CanalesMosaico from '@/components/marketing/mosaico/CanalesMosaico';
import HeroPeriodo from '@/components/marketing/mosaico/HeroPeriodo';
import TarjetaRecuperar from '@/components/marketing/mosaico/TarjetaRecuperar';
import { formatPrecio } from '@/lib/formato';
import { formatoEjePesos } from '@/lib/informes-rango';
import type { Indicador } from '@/lib/marketing-indicadores';
import type { MetricasMarketingDto } from '@/lib/marketing-metricas.tipos';
import type { CanalPagado, Hallazgo, Totales } from '@/lib/marketing-resumen';

export default function SeccionEjecutivo({
  informe,
  google,
  totales,
  hallazgos,
  canales,
  negocio,
  calculando,
}: {
  informe: InformeDto;
  google: TableroAds | null;
  totales: { actual: Totales; anterior: Totales };
  hallazgos: Hallazgo[];
  canales: CanalPagado[];
  /** null mientras no respondan las métricas del negocio. */
  negocio: { metricas: MetricasMarketingDto; clave: Indicador[] } | null;
  calculando: boolean;
}) {
  const m = negocio?.metricas;
  return (
    <div className="mt-5 space-y-4">
      <div className="grid gap-4 @5xl:grid-cols-12">
        <div className="flex flex-col gap-4 @5xl:col-span-8">
          <HeroPeriodo totales={totales} pedidos={informe.resumen.pedidos} />
          {calculando && <HuecoNegocio />}
          {m && (
            <div className="grid flex-1 gap-4 @3xl:grid-cols-12">
              <div className="@3xl:col-span-7">
                <BarrasPildora dias={m.demanda.por_dia_semana} />
              </div>
              <div className="@3xl:col-span-5">
                <TarjetaRecuperar ciclo={m.ciclo_vida} />
              </div>
            </div>
          )}
        </div>
        <div className="@5xl:col-span-4">
          <Agenda
            serie={informe.serie_diaria}
            hallazgos={hallazgos}
            recompra={m?.ciclo_vida.recompra ?? null}
            calculando={calculando}
          />
        </div>
      </div>
      <CanalesMosaico canales={canales} totales={totales.actual} />
      {calculando && <HuecoMetricas />}
      {negocio && <TiraMetricas titulo="Salud del marketing" metricas={negocio.clave} />}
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
    </div>
  );
}
