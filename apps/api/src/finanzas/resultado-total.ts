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

export interface PartesResultado {
  rango: { desde: string; hasta: string };
  economia: EconomiaDto;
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
  const utilidadNeta =
    e.utilidad_bruta - p.nomina - p.publicidad - p.gastosFijos.total;
  return {
    ...p.rango,
    ventas_productos: e.ventas_productos,
    costo_productos: e.ventas_productos - e.utilidad_bruta,
    utilidad_bruta: e.utilidad_bruta,
    cobertura_costos: e.cobertura_costos,
    nomina: p.nomina,
    publicidad: p.publicidad,
    gastos_fijos: p.gastosFijos,
    utilidad_neta: utilidadNeta,
    margen_neto_pct: porcentaje(utilidadNeta, e.ventas_productos),
  };
}
