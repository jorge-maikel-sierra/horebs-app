/** Contrato de `GET /admin/marketing/metricas`: lo que el panel no puede calcular solo. */

export interface PedidoMarketing {
  /** Celular válido del cliente; null si el pedido no identifica a nadie. */
  celular: string | null;
  total: number;
  creado_en: string;
}

export type ClaveSegmento = 'activos' | 'en_riesgo' | 'dormidos' | 'perdidos';

export interface SegmentoDto {
  clave: ClaveSegmento;
  /** Días sin comprar que definen el segmento; `hasta` null = sin tope. */
  desde_dias: number;
  hasta_dias: number | null;
  clientes: number;
  /** Lo que ese grupo ha comprado en toda su historia. */
  valor: number;
}

export interface RecompraDto {
  dias: number;
  elegibles: number;
  recompraron: number;
  pct: number | null;
}

export interface ValorVidaDto {
  /** Clientes cuya primera compra fue hace entre 12 y 24 meses. */
  clientes: number;
  /** Venta media por cliente en sus primeros 12 meses. */
  valor_12m: number | null;
  pedidos_12m: number | null;
}

export interface CicloVidaDto {
  base: number;
  con_recompra_pct: number | null;
  segmentos: SegmentoDto[];
  frecuencia: { rango: string; clientes: number }[];
  /** Pedidos por cliente activo en los últimos 90 días. */
  pedidos_por_activo_90d: number | null;
  recompra: RecompraDto[];
  valor_vida: ValorVidaDto;
  /** Parte de las ventas de 12 meses que hace el 20% que más compra. */
  concentracion_top20_pct: number | null;
  periodo: {
    nuevos: number;
    recurrentes: number;
    ventas_nuevos: number;
    ventas_recurrentes: number;
    /** Pedidos del período con celular válido: la base de todo lo anterior. */
    identificados_pct: number | null;
  };
}

export interface EconomiaDto {
  pedidos: number;
  cancelados: number;
  cancelacion_pct: number | null;
  ventas: number;
  domicilios: number;
  descuento_puntos: number;
  articulos_por_pedido: number | null;
  ventas_productos: number;
  utilidad_bruta: number;
  margen_pct: number | null;
  cobertura_costos: number | null;
  /** Utilidad bruta media de un pedido con costo completo: el techo del costo por pedido. */
  utilidad_por_pedido: number | null;
}

export interface DiaSemanaDto {
  /** 0 = domingo. */
  dia: number;
  fechas: number;
  pedidos: number;
  ventas: number;
  pedidos_por_fecha: number | null;
}

export interface DemandaDto {
  por_dia_semana: DiaSemanaDto[];
  por_hora: { hora: number; pedidos: number }[];
  /** Miércoles y jueves (días con descuento) contra el resto. */
  promo: {
    pedidos_por_dia_promo: number | null;
    pedidos_por_dia_resto: number | null;
  };
}

export interface ReputacionDto {
  /** Reseñas sincronizadas desde Google, no necesariamente todas las de la ficha. */
  total: number;
  promedio: number | null;
  nuevas: number;
  promedio_nuevas: number | null;
  negativas_nuevas: number;
  respondidas_pct: number | null;
  horas_respuesta_mediana: number | null;
  nuevas_por_100_pedidos: number | null;
}

export interface FidelidadDto {
  puntos_ganados: number;
  puntos_canjeados: number;
  canje_pct: number | null;
  minimo_canje: number;
  clientes_con_saldo_canjeable: number;
}

export interface MetricasMarketingDto {
  desde: string;
  hasta: string;
  economia: EconomiaDto;
  ciclo_vida: CicloVidaDto;
  demanda: DemandaDto;
  reputacion: ReputacionDto;
  fidelidad: FidelidadDto;
}
