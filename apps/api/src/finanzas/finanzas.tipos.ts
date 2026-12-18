/** Un gasto fijo mensual del negocio (arriendo, internet, contador…). */
export interface GastoFijo {
  id: string;
  nombre: string;
  monto_mensual: number;
}

export interface GastoFijoPeriodoDto extends GastoFijo {
  /** Lo que le toca al rango consultado: el mensual por los días del rango. */
  monto_periodo: number;
}

export interface GastosFijosPeriodoDto {
  /** `mes_completo`: el rango arranca el día 1 y cada mes cuenta entero; `por_dias`: se reparte por los días. */
  modo: 'mes_completo' | 'por_dias';
  items: GastoFijoPeriodoDto[];
  total: number;
}

/** Un día trabajado, con el sueldo de la semana al que pertenece. */
export interface FilaAsistenciaCosto {
  nomina_semanas: { monto_base: number; dias_esperados: number } | null;
}

export interface ResultadoTotalDto {
  desde: string;
  hasta: string;
  /** Lo que muestra Informes: productos más domicilios. */
  ventas_totales: number;
  domicilios: number;
  ventas_productos: number;
  /** Lo que costaron los insumos de lo vendido (costo vigente de cada variante). */
  costo_productos: number;
  utilidad_bruta: number;
  /** Ventas de líneas sin costo cargado: no restan insumos. */
  ventas_sin_costo: number;
  /** Porcentaje de las ventas de productos que ya tiene costo. */
  cobertura_costos: number | null;
  nomina: number;
  publicidad: number;
  gastos_fijos: GastosFijosPeriodoDto;
  utilidad_neta: number;
  /** Utilidad neta entre ventas de productos, en porcentaje. */
  margen_neto_pct: number | null;
}
