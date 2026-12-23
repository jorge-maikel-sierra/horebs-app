import type { PedidoEconomia } from '../marketing/marketing-economia';
import type { EconomiaDto } from '../marketing/marketing.tipos';
import { porcentaje } from '../marketing/marketing-numeros';
import type {
  FilaAsistenciaCosto,
  GastosFijosPeriodoDto,
  ResultadoTotalDto,
} from './finanzas.tipos';

/** Sueldo de los días trabajados: el monto base de la semana entre sus días esperados. */
export function costoNomina(filas: FilaAsistenciaCosto[]): number {
  const total = filas.reduce((suma, f) => {
    const s = f.nomina_semanas;
    return s && s.dias_esperados > 0
      ? suma + s.monto_base / s.dias_esperados
      : suma;
  }, 0);
  return Math.round(total);
}

export interface CostoInsumos {
  /** Costo vigente de las líneas que sí tienen costo. */
  costo: number;
  /** Ventas de líneas sin costo (sin variante o sin costo cargado): no restan insumos. */
  ventas_sin_costo: number;
}

/**
 * Costo de insumos línea por línea. A diferencia de `resumenRentabilidad`, un
 * pedido con una sola línea sin costo no se descarta entero: las demás líneas
 * sí restan su costo.
 */
export function costoDeInsumos(pedidos: PedidoEconomia[]): CostoInsumos {
  let costo = 0;
  let sinCosto = 0;
  for (const p of pedidos) {
    if (p.estado === 'cancelado') continue;
    for (const i of p.items_pedido ?? []) {
      const unitario = i.variantes_producto?.costo ?? null;
      if (unitario === null) sinCosto += Number(i.subtotal);
      else costo += Number(unitario) * i.cantidad;
    }
  }
  return { costo: Math.round(costo), ventas_sin_costo: Math.round(sinCosto) };
}

export interface PartesResultado {
  rango: { desde: string; hasta: string };
  economia: EconomiaDto;
  insumos: CostoInsumos;
  nomina: number;
  publicidad: number;
  gastosFijos: GastosFijosPeriodoDto;
}

/**
 * Lo que queda después de todo: utilidad bruta (ventas de productos menos el
 * costo de sus insumos) menos nómina, publicidad y gastos fijos. Los
 * domicilios no entran: no son utilidad de los productos.
 */
export function armarResultadoTotal(p: PartesResultado): ResultadoTotalDto {
  const { economia: e } = p;
  const utilidadBruta = e.ventas_productos - p.insumos.costo;
  const utilidadNeta =
    utilidadBruta - p.nomina - p.publicidad - p.gastosFijos.total;
  return {
    ...p.rango,
    ventas_totales: e.ventas,
    domicilios: e.domicilios,
    ventas_productos: e.ventas_productos,
    costo_productos: p.insumos.costo,
    utilidad_bruta: utilidadBruta,
    ventas_sin_costo: p.insumos.ventas_sin_costo,
    cobertura_costos: porcentaje(
      e.ventas_productos - p.insumos.ventas_sin_costo,
      e.ventas_productos,
    ),
    nomina: p.nomina,
    publicidad: p.publicidad,
    gastos_fijos: p.gastosFijos,
    utilidad_neta: utilidadNeta,
    margen_neto_pct: porcentaje(utilidadNeta, e.ventas_productos),
  };
}
