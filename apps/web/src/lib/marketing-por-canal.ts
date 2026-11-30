// Métricas propias de cada sección de Marketing, a partir de lo que ya trae. Puro.
import type { Tablero } from '@/components/anuncios/anuncios.tipos';
import type { TableroAds } from '@/components/google-ads/google-ads.tipos';
import type { CampanaConResultado } from '@/lib/campanas-mensajeria';
import { numeroO, pesosO, porcentajeO, razonO, vecesO } from '@/lib/marketing-formato';
import type { Estado, Indicador } from '@/lib/marketing-indicadores';
import { dividir } from '@/lib/marketing-resumen';

const POR_MIL = 1000;
const CIEN = 100;

const sumar = <T>(lista: T[], f: (x: T) => number) => lista.reduce((s, x) => s + f(x), 0);

function m(clave: string, etiqueta: string, valor: string, formula: string): Indicador {
  return { clave, etiqueta, valor, formula };
}

function estadoMinimo(valor: number | null, minimo: number | null): Estado {
  if (valor === null || minimo === null) return null;
  return valor >= minimo ? 'bien' : 'atencion';
}

const porMil = (inversion: number, impresiones: number) => {
  const v = dividir(inversion, impresiones);
  return v === null ? null : v * POR_MIL;
};

export function metricasMeta(t: Tablero): Indicador[] {
  const gasto = t.general.gasto_total;
  const impresiones = sumar(t.campanas, (c) => c.impresiones);
  const clics = sumar(t.anuncios, (a) => a.clics_enlace);
  const conversaciones = sumar(t.campanas, (c) => c.conversaciones);
  const pedidos = sumar(t.campanas, (c) => c.pedidos);
  const ventas = sumar(t.campanas, (c) => c.ventas);
  const margen = t.general.margen_pct;
  const roas = dividir(ventas, gasto || null);
  const poas = dividir(sumar(t.campanas, (c) => c.utilidad_bruta), gasto || null);
  const equilibrio = margen === null ? null : dividir(CIEN, margen);
  return [
    m('impresiones', 'Impresiones', numeroO(impresiones), 'Veces que se mostraron los anuncios'),
    m('cpm', 'CPM', pesosO(porMil(gasto, impresiones)), 'Gasto ÷ impresiones × 1.000'),
    m('ctr', 'CTR de enlace', razonO(dividir(clics, impresiones)), 'Clics en el enlace ÷ impresiones'),
    m('cpc', 'CPC de enlace', pesosO(dividir(gasto, clics)), 'Gasto ÷ clics en el enlace'),
    m('conversacion', 'Costo por conversación', pesosO(dividir(gasto, conversaciones)), 'Gasto ÷ conversaciones iniciadas'),
    m('cierre', 'Conversación a pedido', razonO(dividir(pedidos, conversaciones)), 'Pedidos atribuidos ÷ conversaciones'),
    m('cpa', 'Costo por pedido atribuido', pesosO(dividir(gasto, pedidos)), 'Gasto ÷ pedidos atribuidos'),
    m('ticket', 'Ticket atribuido', pesosO(dividir(ventas, pedidos)), 'Ventas atribuidas ÷ pedidos atribuidos'),
    {
      ...m('roas', 'ROAS atribuido', vecesO(roas), 'Ventas atribuidas ÷ gasto en Meta'),
      lectura: `Equilibrio: ${vecesO(equilibrio)}.`,
      estado: estadoMinimo(roas, equilibrio),
    },
    {
      ...m('poas', 'POAS atribuido', vecesO(poas), 'Utilidad de los pedidos atribuidos ÷ gasto'),
      lectura: 'Solo suma pedidos con costo completo.',
      estado: estadoMinimo(poas, 1),
    },
  ];
}

function calidadMedia(t: TableroAds): number | null {
  const conNota = t.palabras.filter((p) => p.qs !== null);
  return dividir(
    sumar(conNota, (p) => (p.qs ?? 0) * p.impresiones),
    sumar(conNota, (p) => p.impresiones),
  );
}

export function metricasGoogle(t: TableroAds): Indicador[] {
  const r = t.resumen;
  const n = t.negocio;
  return [
    m('impresiones', 'Impresiones', numeroO(r.impresiones), 'Según Google Ads'),
    m('clics', 'Clics', numeroO(r.clics), 'Según Google Ads'),
    m('ctr', 'CTR', razonO(r.ctr), 'Clics ÷ impresiones'),
    m('cpc', 'CPC', pesosO(r.cpc), 'Gasto ÷ clics'),
    m('cpm', 'CPM', pesosO(porMil(r.gasto, r.impresiones)), 'Gasto ÷ impresiones × 1.000'),
    m('cvr', 'Tasa de conversión', razonO(r.cvr), 'Conversiones de Google ÷ clics'),
    m('llamadas', 'Llamadas', numeroO(r.llamadas), 'Según Google Ads'),
    m('qs', 'Nivel de calidad medio', numeroO(calidadMedia(t)), 'Ponderado por impresiones, de 1 a 10'),
    m('roas-ads', 'ROAS según Google', vecesO(r.roas_ads), 'Valor de conversión ÷ gasto'),
    {
      ...m('roas-real', 'ROAS con pedidos reales', vecesO(n.roas_google), 'Ventas con origen Google ÷ gasto en Google'),
      lectura: n.cota_inferior ? 'Es un piso: pocos pedidos traen origen.' : undefined,
    },
    m('cpa-real', 'Costo por pedido real', pesosO(n.cpa_google), 'Gasto en Google ÷ pedidos con origen Google'),
  ];
}

export function metricasPropias(campanas: CampanaConResultado[]): Indicador[] {
  // Las tasas por destinatario solo usan campañas que registraron a cuántos se envió.
  const conEnvio = campanas.filter((c) => c.destinatarios !== null);
  const enviados = sumar(conEnvio, (c) => c.destinatarios ?? 0);
  const costo = sumar(campanas, (c) => c.costo ?? 0);
  const pedidos = sumar(campanas, (c) => c.resultado.pedidos);
  const ventas = sumar(campanas, (c) => c.resultado.ventas);
  const utilidad = sumar(campanas, (c) => c.resultado.utilidad_bruta);
  const retorno = dividir(utilidad - costo, costo || null);
  const conversion = dividir(sumar(conEnvio, (c) => c.resultado.pedidos), enviados || null);
  return [
    m('enviados', 'Destinatarios', numeroO(enviados), `Registrados en ${conEnvio.length} de ${campanas.length} campañas`),
    m('conversion', 'Pedidos por envío', razonO(conversion), 'Pedidos ÷ destinatarios'),
    m('venta-envio', 'Venta por destinatario', pesosO(dividir(sumar(conEnvio, (c) => c.resultado.ventas), enviados || null)), 'Ventas ÷ destinatarios'),
    m('cpa', 'Costo por pedido', pesosO(costo ? dividir(costo, pedidos) : null), 'Costo ÷ pedidos atribuidos'),
    m('roas', 'ROAS', vecesO(dividir(ventas, costo || null)), 'Ventas atribuidas ÷ costo'),
    {
      ...m('roi', 'ROI sobre utilidad', porcentajeO(retorno === null ? null : retorno * CIEN), '(Utilidad de productos − costo) ÷ costo'),
      estado: estadoMinimo(retorno, 0),
    },
  ];
}
