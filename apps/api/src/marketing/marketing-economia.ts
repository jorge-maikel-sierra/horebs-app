/** Economía y demanda del período. Puro, sin Nest. */
import { resumenRentabilidad, type FilaItemCosto } from '../admin/rentabilidad';
import { DIAS_CON_PROMO, diaSemanaBogota } from '../common/promocion';
import { fechaBogota, minutosBogota } from '../common/horario';
import {
  DIAS_POR_SEMANA,
  MINUTOS_POR_HORA,
  MS_POR_DIA,
} from '../common/tiempo';
import { porcentaje, promedio, sumar } from './marketing-numeros';
import type { DemandaDto, EconomiaDto } from './marketing.tipos';

export interface PedidoEconomia {
  total: number | string;
  estado: string;
  created_at: string;
  costo_domicilio: number | string | null;
  descuento_puntos: number | string | null;
  items_pedido: (FilaItemCosto & { cantidad: number })[] | null;
}

const DIAS_SEMANA = Array.from({ length: DIAS_POR_SEMANA }, (_, dia) => dia);

export function armarEconomia(pedidos: PedidoEconomia[]): EconomiaDto {
  const vigentes = pedidos.filter((p) => p.estado !== 'cancelado');
  const cancelados = pedidos.length - vigentes.length;
  const r = resumenRentabilidad(vigentes);
  const completos = vigentes.filter(
    (p) => resumenRentabilidad([p]).cobertura_costos === 100,
  ).length;
  return {
    pedidos: vigentes.length,
    cancelados,
    cancelacion_pct: porcentaje(cancelados, pedidos.length),
    ventas: sumar(vigentes, (p) => Number(p.total)),
    domicilios: sumar(vigentes, (p) => Number(p.costo_domicilio ?? 0)),
    descuento_puntos: sumar(vigentes, (p) => Number(p.descuento_puntos ?? 0)),
    articulos_por_pedido: promedio(
      sumar(vigentes, (p) => sumar(p.items_pedido ?? [], (i) => i.cantidad)),
      vigentes.length,
    ),
    ventas_productos: r.ventas_productos,
    utilidad_bruta: r.utilidad_bruta,
    margen_pct: r.margen_pct,
    cobertura_costos: r.cobertura_costos,
    utilidad_por_pedido: promedio(r.utilidad_bruta, completos),
  };
}

/** Las fechas AAAA-MM-DD entre dos días, ambos incluidos. */
export function fechasEntre(desde: string, hasta: string): string[] {
  const fin = Date.parse(`${hasta}T00:00:00Z`);
  const fechas: string[] = [];
  for (let t = Date.parse(`${desde}T00:00:00Z`); t <= fin; t += MS_POR_DIA) {
    fechas.push(new Date(t).toISOString().slice(0, 'AAAA-MM-DD'.length));
  }
  return fechas;
}

const diaDeFecha = (fecha: string): number =>
  new Date(`${fecha}T00:00:00Z`).getUTCDay();

export function armarDemanda(
  pedidos: { total: number; creado_en: string }[],
  rango: { desde: string; hasta: string },
): DemandaDto {
  const fechas = fechasEntre(rango.desde, rango.hasta);
  const filas = pedidos
    .map((p) => ({ total: p.total, en: new Date(p.creado_en) }))
    .filter(({ en }) => {
      const dia = fechaBogota(en);
      return dia >= rango.desde && dia <= rango.hasta;
    })
    .map(({ total, en }) => ({
      total,
      dia: diaSemanaBogota(en),
      hora: Math.floor(minutosBogota(en) / MINUTOS_POR_HORA),
    }));
  const porFecha = (promo: boolean): number | null => {
    const es = (dia: number): boolean => DIAS_CON_PROMO.includes(dia) === promo;
    return promedio(
      filas.filter((f) => es(f.dia)).length,
      fechas.filter((f) => es(diaDeFecha(f))).length,
    );
  };
  const horas = [...new Set(filas.map((f) => f.hora))].sort((a, b) => a - b);
  return {
    por_dia_semana: DIAS_SEMANA.map((dia) => {
      const delDia = filas.filter((f) => f.dia === dia);
      const veces = fechas.filter((f) => diaDeFecha(f) === dia).length;
      return {
        dia,
        fechas: veces,
        pedidos: delDia.length,
        ventas: sumar(delDia, (f) => f.total),
        pedidos_por_fecha: promedio(delDia.length, veces),
      };
    }),
    por_hora: horas.map((hora) => ({
      hora,
      pedidos: filas.filter((f) => f.hora === hora).length,
    })),
    promo: {
      pedidos_por_dia_promo: porFecha(true),
      pedidos_por_dia_resto: porFecha(false),
    },
  };
}
