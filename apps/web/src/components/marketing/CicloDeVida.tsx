import Panel from '@/components/informes/Panel';
import RankingBarras from '@/components/informes/RankingBarras';
import TiraMetricas from '@/components/marketing/TiraMetricas';
import { plural } from '@/components/informes/informes.tipos';
import { numeroO, pesosO, porcentajeO } from '@/lib/marketing-formato';
import type { CicloVidaDto, ClaveSegmento } from '@/lib/marketing-metricas.tipos';

/** Qué hacer con cada grupo. Los cortes en días son una definición del panel. */
const SEGMENTO: Record<ClaveSegmento, [string, string]> = {
  activos: ['Activos', 'Subir ticket y pedir reseña'],
  en_riesgo: ['En riesgo', 'Recordatorio antes de que se enfríen'],
  dormidos: ['Dormidos', 'Campaña de regreso con motivo concreto'],
  perdidos: ['Perdidos', 'Reactivación masiva, bajo costo'],
};

export default function CicloDeVida({ ciclo }: { ciclo: CicloVidaDto }) {
  const p = ciclo.periodo;
  return (
    <div className="space-y-4">
      <TiraMetricas
        titulo="Clientes del período"
        descripcion={`Solo pedidos con celular válido: ${porcentajeO(p.identificados_pct)} de los del período.`}
        metricas={[
          { clave: 'nuevos', etiqueta: 'Clientes nuevos', valor: numeroO(p.nuevos), formula: 'Primera compra dentro del período', lectura: `${pesosO(p.ventas_nuevos)} en ventas` },
          { clave: 'recurrentes', etiqueta: 'Clientes recurrentes', valor: numeroO(p.recurrentes), formula: 'Ya habían comprado antes', lectura: `${pesosO(p.ventas_recurrentes)} en ventas` },
          { clave: 'repite', etiqueta: 'Base que ha repetido', valor: porcentajeO(ciclo.con_recompra_pct), formula: 'Clientes con 2 o más pedidos ÷ base' },
          { clave: 'frecuencia', etiqueta: 'Frecuencia en 90 días', valor: numeroO(ciclo.pedidos_por_activo_90d), formula: 'Pedidos ÷ clientes que compraron en 90 días' },
          { clave: 'top', etiqueta: 'Peso del 20% que más compra', valor: porcentajeO(ciclo.concentracion_top20_pct), formula: 'Sus ventas ÷ ventas identificadas en 12 meses' },
          { clave: 'base', etiqueta: 'Base identificada', valor: numeroO(ciclo.base), formula: 'Celulares distintos con alguna compra' },
        ]}
      />
      <div className="grid gap-4 @4xl:grid-cols-2">
        <Panel titulo="Segmentos por última compra" subtitulo="Cada grupo pide un mensaje distinto">
          <RankingBarras
            tono="naranja"
            formato={(n) => plural(n, 'cliente')}
            vacio="Sin clientes identificados."
            filas={ciclo.segmentos.map((s) => ({
              clave: s.clave,
              etiqueta: SEGMENTO[s.clave][0],
              extra: s.hasta_dias === null ? `más de ${s.desde_dias - 1} días` : `${s.desde_dias}–${s.hasta_dias} días`,
              valor: s.clientes,
              detalle: `${SEGMENTO[s.clave][1]} · ${pesosO(s.valor)} comprado`,
            }))}
          />
        </Panel>
        <Panel titulo="Cuántas veces compran" subtitulo="Escalera de lealtad de toda la base">
          <RankingBarras
            tono="azul"
            formato={(n) => plural(n, 'cliente')}
            vacio="Sin clientes identificados."
            filas={ciclo.frecuencia.map((f) => ({
              clave: f.rango,
              etiqueta: f.rango,
              valor: f.clientes,
              detalle: porcentajeO(ciclo.base ? (f.clientes / ciclo.base) * 100 : null),
            }))}
          />
        </Panel>
      </div>
    </div>
  );
}
