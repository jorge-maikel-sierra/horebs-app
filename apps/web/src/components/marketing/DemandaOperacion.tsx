import GraficoColumnas from '@/components/informes/GraficoColumnas';
import Panel from '@/components/informes/Panel';
import TiraMetricas from '@/components/marketing/TiraMetricas';
import { plural } from '@/components/informes/informes.tipos';
import { numeroO, pesosO, porcentajeO } from '@/lib/marketing-formato';
import type { DemandaDto, EconomiaDto } from '@/lib/marketing-metricas.tipos';

const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
/** Lunes primero, como se planea la semana. */
const ORDEN = [1, 2, 3, 4, 5, 6, 0];

const hora = (h: number) => `${h % 12 || 12} ${h < 12 ? 'a. m.' : 'p. m.'}`;

/** Margen de la venta y cuándo pide la gente: define presupuesto y horario de los anuncios. */
export default function DemandaOperacion({ economia: e, demanda }: { economia: EconomiaDto; demanda: DemandaDto }) {
  const dias = ORDEN.flatMap((d) => demanda.por_dia_semana.filter((x) => x.dia === d));
  return (
    <div className="space-y-4">
      <TiraMetricas
        titulo="Margen y operación"
        descripcion="Solo pedidos de esta plataforma. La utilidad es de productos, con el costo vigente."
        metricas={[
          { clave: 'utilidad', etiqueta: 'Utilidad bruta', valor: pesosO(e.utilidad_bruta), formula: 'Venta de productos − su costo', lectura: `Margen ${porcentajeO(e.margen_pct)}` },
          { clave: 'upp', etiqueta: 'Utilidad por pedido', valor: pesosO(e.utilidad_por_pedido), formula: 'Utilidad ÷ pedidos con costo completo' },
          { clave: 'articulos', etiqueta: 'Artículos por pedido', valor: numeroO(e.articulos_por_pedido), formula: 'Unidades ÷ pedidos', lectura: 'Sube con combos, bebidas y adicionales.' },
          { clave: 'cancelacion', etiqueta: 'Cancelación', valor: porcentajeO(e.cancelacion_pct), formula: 'Cancelados ÷ pedidos creados', lectura: plural(e.cancelados, 'cancelado') },
          { clave: 'domicilios', etiqueta: 'Domicilio cobrado', valor: pesosO(e.domicilios), formula: 'Suma del costo de domicilio' },
          { clave: 'puntos', etiqueta: 'Descuento por puntos', valor: pesosO(e.descuento_puntos), formula: 'Suma de lo canjeado en pedidos' },
        ]}
      />
      <TiraMetricas
        titulo="Efecto del miércoles y jueves"
        descripcion="Comparación simple: no separa el efecto del descuento del de ser entre semana."
        metricas={[
          { clave: 'promo', etiqueta: 'Pedidos por día con descuento', valor: numeroO(demanda.promo.pedidos_por_dia_promo), formula: 'Pedidos de miércoles y jueves ÷ esos días' },
          { clave: 'resto', etiqueta: 'Pedidos por día del resto', valor: numeroO(demanda.promo.pedidos_por_dia_resto), formula: 'Pedidos de los otros días ÷ esos días' },
        ]}
      />
      <div className="grid gap-4 @4xl:grid-cols-2">
        <Panel titulo="Pedidos promedio por día de la semana" subtitulo="Dónde empujar y dónde no hace falta">
          <GraficoColumnas
            tono="naranja"
            nombreValor="Pedidos por día"
            formatoValor={numeroO}
            formatoEje={numeroO}
            puntos={dias.map((d) => ({
              clave: String(d.dia),
              etiqueta: DIAS[d.dia],
              etiquetaLarga: DIAS[d.dia],
              valor: d.pedidos_por_fecha ?? 0,
              detalle: `${plural(d.pedidos, 'pedido')} · ${pesosO(d.ventas)}`,
            }))}
          />
        </Panel>
        <Panel titulo="Pedidos por hora" subtitulo="Hora de Bogotá en que se registró el pedido">
          <GraficoColumnas
            tono="azul"
            enteros
            nombreValor="Pedidos"
            formatoValor={numeroO}
            formatoEje={numeroO}
            puntos={demanda.por_hora.map((h) => ({
              clave: String(h.hora),
              etiqueta: hora(h.hora),
              etiquetaLarga: hora(h.hora),
              valor: h.pedidos,
            }))}
          />
        </Panel>
      </div>
    </div>
  );
}
