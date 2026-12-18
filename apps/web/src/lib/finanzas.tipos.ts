/** Lo que responde `GET /admin/finanzas/resultado` y `/gastos-fijos`. */
export type GastoFijo = { id: string; nombre: string; monto_mensual: number };

export type ResultadoTotal = {
  desde: string;
  hasta: string;
  ventas_productos: number;
  costo_productos: number;
  utilidad_bruta: number;
  cobertura_costos: number | null;
  nomina: number;
  publicidad: number;
  gastos_fijos: {
    items: (GastoFijo & { monto_periodo: number })[];
    total: number;
  };
  utilidad_neta: number;
  margen_neto_pct: number | null;
};
