/**
 * Ciclo de vida de los clientes con el historial completo (en vivo y
 * WooCommerce), unidos por celular. Puro, sin Nest.
 */
import { MS_POR_DIA } from '../common/tiempo';
import { mediana, porcentaje, promedio, sumar } from './marketing-numeros';
import type {
  CicloVidaDto,
  PedidoMarketing,
  RecompraDto,
  SegmentoDto,
  ValorVidaDto,
} from './marketing.tipos';

const LARGO_CELULAR = 10;
const CELULAR = /^3\d{9}$/;
/** 7 o más veces el mismo dígito seguido es un número de relleno de la caja. */
const RELLENO = /(\d)\1{6}/;

const DIAS_MES = 30;
const DIAS_TRIMESTRE = 90;
const DIAS_SEMESTRE = 180;
const DIAS_ANIO = 365;
const DOS_MESES = 60;
const VENTANAS = [DIAS_MES, DOS_MESES, DIAS_TRIMESTRE];
const CUOTA_TOP = 0.2;

const SEGMENTOS: Pick<SegmentoDto, 'clave' | 'desde_dias' | 'hasta_dias'>[] = [
  { clave: 'activos', desde_dias: 0, hasta_dias: DIAS_MES },
  { clave: 'en_riesgo', desde_dias: DIAS_MES + 1, hasta_dias: DIAS_TRIMESTRE },
  {
    clave: 'dormidos',
    desde_dias: DIAS_TRIMESTRE + 1,
    hasta_dias: DIAS_SEMESTRE,
  },
  { clave: 'perdidos', desde_dias: DIAS_SEMESTRE + 1, hasta_dias: null },
];

const FRECUENCIAS = [
  { rango: '1 pedido', min: 1, max: 1 },
  { rango: '2 a 3', min: 2, max: 3 },
  { rango: '4 a 9', min: 4, max: 9 },
  { rango: '10 o más', min: 10, max: Number.POSITIVE_INFINITY },
];

/** Los 10 dígitos de un celular colombiano real, o null. */
export function celularValido(telefono: string | null): string | null {
  const digitos = (telefono ?? '').replace(/\D/g, '').slice(-LARGO_CELULAR);
  return CELULAR.test(digitos) && !RELLENO.test(digitos) ? digitos : null;
}

interface Compra {
  en: number;
  total: number;
}

/** Compras de cada celular hasta `corte`, de la primera a la última. */
export function historialPorCliente(
  pedidos: PedidoMarketing[],
  corte: number,
): Compra[][] {
  const mapa = new Map<string, Compra[]>();
  for (const p of pedidos) {
    const en = Date.parse(p.creado_en);
    if (!p.celular || en > corte) continue;
    const lista = mapa.get(p.celular) ?? [];
    lista.push({ en, total: p.total });
    mapa.set(p.celular, lista);
  }
  return [...mapa.values()].map((l) => l.sort((a, b) => a.en - b.en));
}

const gasto = (c: Compra[]): number => sumar(c, (x) => x.total);
const primera = (c: Compra[]): number => c.at(0)?.en ?? 0;
const diasDesde = (en: number, corte: number): number =>
  Math.floor((corte - en) / MS_POR_DIA);

function segmentar(clientes: Compra[][], corte: number): SegmentoDto[] {
  return SEGMENTOS.map((s) => {
    const grupo = clientes.filter((c) => {
      const dias = diasDesde(c.at(-1)?.en ?? 0, corte);
      return dias >= s.desde_dias && dias <= (s.hasta_dias ?? dias);
    });
    return { ...s, clientes: grupo.length, valor: sumar(grupo, gasto) };
  });
}

/** Solo cuentan quienes ya tuvieron `dias` completos para volver. */
function recompraEn(
  clientes: Compra[][],
  corte: number,
  dias: number,
): RecompraDto {
  const elegibles = clientes.filter((c) => {
    const antiguedad = diasDesde(primera(c), corte);
    return antiguedad >= dias && antiguedad <= DIAS_ANIO;
  });
  const recompraron = elegibles.filter((c) => {
    const segunda = c.at(1);
    return segunda && segunda.en - primera(c) <= dias * MS_POR_DIA;
  }).length;
  return {
    dias,
    elegibles: elegibles.length,
    recompraron,
    pct: porcentaje(recompraron, elegibles.length),
  };
}

/** Valor observado, no proyectado: la cohorte ya cumplió sus 12 meses. */
function valorDeVida(clientes: Compra[][], corte: number): ValorVidaDto {
  const cohorte = clientes.filter((c) => {
    const antiguedad = diasDesde(primera(c), corte);
    return antiguedad >= DIAS_ANIO && antiguedad < DIAS_ANIO + DIAS_ANIO;
  });
  const primerAnio = cohorte.map((c) =>
    c.filter((x) => x.en - primera(c) < DIAS_ANIO * MS_POR_DIA),
  );
  return {
    clientes: cohorte.length,
    valor_12m: promedio(sumar(primerAnio, gasto), cohorte.length),
    pedidos_12m: promedio(
      sumar(primerAnio, (c) => c.length),
      cohorte.length,
    ),
  };
}

const recientes = (c: Compra[], corte: number, dias: number): Compra[] =>
  c.filter((x) => corte - x.en <= dias * MS_POR_DIA);

function concentracion(clientes: Compra[][], corte: number): number | null {
  const ventas = clientes
    .map((c) => gasto(recientes(c, corte, DIAS_ANIO)))
    .filter((v) => v > 0)
    .sort((a, b) => b - a);
  const top = ventas.slice(0, Math.ceil(ventas.length * CUOTA_TOP));
  return porcentaje(
    sumar(top, (v) => v),
    sumar(ventas, (v) => v),
  );
}

function pedidosPorActivo(clientes: Compra[][], corte: number): number | null {
  const activos = clientes
    .map((c) => recientes(c, corte, DIAS_TRIMESTRE).length)
    .filter((n) => n > 0);
  return promedio(
    sumar(activos, (n) => n),
    activos.length,
  );
}

export interface Ventana {
  inicio: number;
  corte: number;
}

function delPeriodo(
  pedidos: PedidoMarketing[],
  clientes: Compra[][],
  { inicio, corte }: Ventana,
): CicloVidaDto['periodo'] {
  const compradores = clientes.filter((c) => c.some((x) => x.en >= inicio));
  const nuevos = compradores.filter((c) => primera(c) >= inicio);
  const ventas = (lista: Compra[][]): number =>
    sumar(lista, (c) => gasto(c.filter((x) => x.en >= inicio)));
  const enRango = pedidos.filter((p) => {
    const en = Date.parse(p.creado_en);
    return en >= inicio && en <= corte;
  });
  return {
    nuevos: nuevos.length,
    recurrentes: compradores.length - nuevos.length,
    ventas_nuevos: ventas(nuevos),
    ventas_recurrentes: ventas(compradores) - ventas(nuevos),
    identificados_pct: porcentaje(
      enRango.filter((p) => p.celular).length,
      enRango.length,
    ),
  };
}

export function armarCicloVida(
  pedidos: PedidoMarketing[],
  ventana: Ventana,
): CicloVidaDto {
  const { corte } = ventana;
  const clientes = historialPorCliente(pedidos, corte);
  return {
    base: clientes.length,
    con_recompra_pct: porcentaje(
      clientes.filter((c) => c.length > 1).length,
      clientes.length,
    ),
    segmentos: segmentar(clientes, corte),
    frecuencia: FRECUENCIAS.map(({ rango, min, max }) => ({
      rango,
      clientes: clientes.filter((c) => c.length >= min && c.length <= max)
        .length,
    })),
    pedidos_por_activo_90d: pedidosPorActivo(clientes, corte),
    recompra: VENTANAS.map((d) => recompraEn(clientes, corte, d)),
    valor_vida: valorDeVida(clientes, corte),
    concentracion_top20_pct: concentracion(clientes, corte),
    periodo: delPeriodo(pedidos, clientes, ventana),
  };
}

export { mediana };
