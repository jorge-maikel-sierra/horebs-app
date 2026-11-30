// Economía unitaria de la publicidad. Puro. null = no se puede saber.
import type { MetricasMarketingDto } from '@/lib/marketing-metricas.tipos';
import { dividir, type CanalPagado, type Totales } from '@/lib/marketing-resumen';
import { numeroO, pesosO, porcentajeO, vecesO } from '@/lib/marketing-formato';

/** Regla de referencia del sector, no un dato de Horebs: LTV ≥ 3 × CAC. */
export const LTV_CAC_SANO = 3;

export type Estado = 'bien' | 'atencion' | null;

export type Indicador = {
  clave: string;
  etiqueta: string;
  valor: string;
  /** Cómo se calcula, a la vista para que la cifra se pueda discutir. */
  formula: string;
  lectura?: string;
  estado?: Estado;
};

const por = (a: number | null, b: number | null) => (a === null || b === null ? null : a * b);

function comparar(valor: number | null, minimo: number | null): Estado {
  if (valor === null || minimo === null) return null;
  return valor >= minimo ? 'bien' : 'atencion';
}

export function economiaPublicidad(
  t: Totales,
  canales: CanalPagado[],
  m: MetricasMarketingDto | null,
) {
  const margenPct = m?.economia.margen_pct ?? null;
  const margen = margenPct === null ? null : margenPct / 100;
  // Con inversión cero no hay costos ni retornos que mostrar.
  const inversion = t.inversion || null;
  const atribuidas = canales.reduce((s, c) => s + c.ventas, 0);
  const pedidosAtribuidos = canales.reduce((s, c) => s + c.pedidos, 0);
  const roas = dividir(atribuidas, inversion);
  const poas = por(roas, margen);
  const cac = dividir(inversion, m?.ciclo_vida.periodo.nuevos || null);
  const ltv = por(m?.ciclo_vida.valor_vida.valor_12m ?? null, margen);
  return {
    margen,
    inversion,
    atribuidas,
    pedidosAtribuidos,
    roas,
    roasEquilibrio: dividir(1, margen),
    poas,
    roi: poas === null ? null : (poas - 1) * 100,
    mer: dividir(t.ventas, inversion),
    utilidadTrasPublicidad:
      t.inversion === null || !m ? null : m.economia.utilidad_bruta - t.inversion,
    utilidadEnPublicidad: por(dividir(t.inversion, m?.economia.utilidad_bruta || null), 100),
    cpa: dividir(inversion, pedidosAtribuidos || null),
    cac,
    ltv,
    ltvCac: dividir(ltv, cac),
    cacMaximo: dividir(ltv, LTV_CAC_SANO),
    recuperacion: dividir(cac, m?.economia.utilidad_por_pedido ?? null),
  };
}

export type EconomiaPublicidad = ReturnType<typeof economiaPublicidad>;

/** Las seis que se miran primero. */
export function indicadoresClave(e: EconomiaPublicidad, m: MetricasMarketingDto): Indicador[] {
  const recompra = m.ciclo_vida.recompra.find((r) => r.dias === 30);
  return [
    {
      clave: 'poas',
      etiqueta: 'POAS estimado',
      valor: vecesO(e.poas),
      formula: 'Ventas atribuidas × margen ÷ inversión',
      lectura: 'Por debajo de 1x la publicidad atribuida no se paga sola.',
      estado: comparar(e.poas, 1),
    },
    {
      clave: 'cac',
      etiqueta: 'CAC combinado',
      valor: pesosO(e.cac),
      formula: 'Inversión ÷ todos los clientes nuevos',
      lectura: `Techo sugerido: ${pesosO(e.cacMaximo)}.`,
      estado: e.cac === null || e.cacMaximo === null ? null : e.cac <= e.cacMaximo ? 'bien' : 'atencion',
    },
    {
      clave: 'ltv-cac',
      etiqueta: 'LTV : CAC',
      valor: vecesO(e.ltvCac),
      formula: 'Utilidad a 12 meses por cliente ÷ CAC',
      lectura: `Referencia del sector: ${LTV_CAC_SANO}x o más.`,
      estado: comparar(e.ltvCac, LTV_CAC_SANO),
    },
    {
      clave: 'recompra',
      etiqueta: 'Recompra a 30 días',
      valor: porcentajeO(recompra?.pct ?? null),
      formula: 'Nuevos que volvieron en 30 días ÷ nuevos con 30 días cumplidos',
      lectura: `${recompra?.recompraron ?? 0} de ${recompra?.elegibles ?? 0} clientes.`,
    },
    {
      clave: 'activos',
      etiqueta: 'Clientes activos',
      valor: numeroO(m.ciclo_vida.segmentos.find((s) => s.clave === 'activos')?.clientes ?? null),
      formula: 'Compraron en los últimos 30 días',
      lectura: `De ${numeroO(m.ciclo_vida.base)} clientes identificados.`,
    },
    {
      clave: 'utilidad',
      etiqueta: 'Utilidad tras publicidad',
      valor: pesosO(e.utilidadTrasPublicidad),
      formula: 'Utilidad bruta de productos − inversión',
      lectura: 'Antes de nómina, arriendo, empaques y domiciliario.',
      estado: comparar(e.utilidadTrasPublicidad, 0),
    },
  ];
}

export function indicadoresRetorno(e: EconomiaPublicidad): Indicador[] {
  return [
    {
      clave: 'mer',
      etiqueta: 'MER (retorno total)',
      valor: vecesO(e.mer),
      formula: 'Todas las ventas ÷ toda la inversión',
      lectura: 'Mide el negocio completo: incluye ventas que llegarían sin anuncios.',
    },
    {
      clave: 'roas',
      etiqueta: 'ROAS atribuido',
      valor: vecesO(e.roas),
      formula: 'Ventas atribuidas ÷ toda la inversión',
      lectura: `Equilibrio: ${vecesO(e.roasEquilibrio)}. Es un piso: hay pedidos sin origen.`,
      estado: comparar(e.roas, e.roasEquilibrio),
    },
    {
      clave: 'roas-equilibrio',
      etiqueta: 'ROAS de equilibrio',
      valor: vecesO(e.roasEquilibrio),
      formula: '1 ÷ margen bruto',
      lectura: 'El mínimo para no perder plata en producto.',
    },
    {
      clave: 'roi',
      etiqueta: 'ROI atribuido estimado',
      valor: porcentajeO(e.roi),
      formula: '(Utilidad atribuida − inversión) ÷ inversión',
      lectura: 'Con el margen promedio; no es incremental.',
      estado: comparar(e.roi, 0),
    },
    {
      clave: 'cpa',
      etiqueta: 'Costo por pedido atribuido',
      valor: pesosO(e.cpa),
      formula: 'Inversión ÷ pedidos atribuidos',
    },
    {
      clave: 'peso',
      etiqueta: 'Utilidad que se va en publicidad',
      valor: porcentajeO(e.utilidadEnPublicidad),
      formula: 'Inversión ÷ utilidad bruta',
    },
  ];
}

export function indicadoresUnitarios(e: EconomiaPublicidad, m: MetricasMarketingDto): Indicador[] {
  const { economia: eco, ciclo_vida: c } = m;
  return [
    {
      clave: 'margen',
      etiqueta: 'Margen bruto',
      valor: porcentajeO(eco.margen_pct),
      formula: '(Venta de productos − costo) ÷ venta de productos',
      lectura: `Con costo vigente en el ${porcentajeO(eco.cobertura_costos)} de las ventas. No resta descuentos.`,
    },
    {
      clave: 'utilidad-pedido',
      etiqueta: 'Utilidad por pedido',
      valor: pesosO(eco.utilidad_por_pedido),
      formula: 'Utilidad bruta ÷ pedidos con costo completo',
      lectura: 'Pagar más que esto por un pedido es perder en la primera compra.',
    },
    {
      clave: 'ltv-venta',
      etiqueta: 'LTV a 12 meses (venta)',
      valor: pesosO(c.valor_vida.valor_12m),
      formula: 'Venta media en el primer año de cada cliente',
      lectura: `${numeroO(c.valor_vida.clientes)} clientes con su año cumplido · ${numeroO(c.valor_vida.pedidos_12m)} pedidos cada uno.`,
    },
    {
      clave: 'ltv-margen',
      etiqueta: 'LTV a 12 meses (utilidad)',
      valor: pesosO(e.ltv),
      formula: 'LTV en venta × margen bruto actual',
    },
    {
      clave: 'cac-maximo',
      etiqueta: 'CAC máximo sugerido',
      valor: pesosO(e.cacMaximo),
      formula: `LTV en utilidad ÷ ${LTV_CAC_SANO}`,
    },
    {
      clave: 'recuperacion',
      etiqueta: 'Pedidos para recuperar el CAC',
      valor: numeroO(e.recuperacion),
      formula: 'CAC ÷ utilidad por pedido',
    },
  ];
}
