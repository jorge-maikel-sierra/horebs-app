import { diaLocal, horaLocal } from './fechas-bogota';
import type { ClienteHistorial } from './plantillas-whatsapp';

/**
 * Recompra según la costumbre de cada cliente: si suele pedir un día de la
 * semana a cierta hora, el bot le escribe ese día un rato antes con "¿lo
 * mismo de siempre?". Todo puro: recibe los pedidos ya en hora de Bogotá.
 */

export interface PedidoLocal {
  /** Fecha local de Bogotá, 'YYYY-MM-DD'. */
  dia: string;
  /** Hora local de Bogotá, 0–23. */
  hora: number;
}

export interface Habito {
  /** 0 = domingo … 6 = sábado. */
  diaSemana: number;
  /** Hora local a la que suele pedir ese día (mediana). */
  hora: number;
  /** Días distintos con pedido en ese día de la semana. */
  pedidosEseDia: number;
  /** Días distintos con pedido en total. */
  total: number;
}

/** Con menos de 3 días de compra no hay costumbre que leer. */
const MIN_DIAS_CON_PEDIDO = 3;
const MIN_PEDIDOS_MISMO_DIA = 2;
/** El día habitual concentra al menos el 40% de sus compras. */
const PROPORCION_MINIMA = 0.4;
/** No se le ofrece a quien compró hace menos de 6 días. */
export const MIN_DIAS_DESDE_ULTIMO = 6;
/** Pasado mes y medio sin pedir, la costumbre se perdió: sigue la secuencia de dormidos. */
export const MAX_DIAS_DESDE_ULTIMO = 45;
/** El mensaje sale una hora antes de su hora de siempre… */
const HORAS_DE_ANTICIPO = 1;
/** …pero nunca antes de que el bot tome pedidos (11 a. m.) ni desde las 9 p. m. */
const HORA_MIN_OFERTA = 11;
const HORA_MAX_OFERTA = 20;
const MEDIODIA_UTC = 'T12:00:00Z';
const MITAD = 2;

export function diaDeLaSemana(dia: string): number {
  return new Date(`${dia}${MEDIODIA_UTC}`).getUTCDay();
}

function medianaBaja(valores: number[]): number {
  const orden = [...valores].sort((a, b) => a - b);
  return orden[Math.floor((orden.length - 1) / MITAD)];
}

/** Un pedido por fecha: dos pedidos la misma noche no hacen costumbre. */
function unoPorDia(pedidos: PedidoLocal[]): PedidoLocal[] {
  const porDia = new Map<string, PedidoLocal>();
  for (const p of pedidos) if (!porDia.has(p.dia)) porDia.set(p.dia, p);
  return [...porDia.values()];
}

/** El día de la semana con más compras; empate → el de la compra más reciente. */
function diaMasFrecuente(pedidos: PedidoLocal[]): number {
  const conteo = new Map<number, { n: number; ultimo: string }>();
  for (const p of pedidos) {
    const d = diaDeLaSemana(p.dia);
    const previo = conteo.get(d) ?? { n: 0, ultimo: '' };
    conteo.set(d, {
      n: previo.n + 1,
      ultimo: p.dia > previo.ultimo ? p.dia : previo.ultimo,
    });
  }
  const [mejor] = [...conteo.entries()].sort(
    ([, a], [, b]) => b.n - a.n || b.ultimo.localeCompare(a.ultimo),
  );
  return mejor[0];
}

/** La costumbre del cliente, o null si no pide con regularidad un mismo día. */
export function habitoDe(pedidos: PedidoLocal[]): Habito | null {
  const dias = unoPorDia(pedidos);
  if (dias.length < MIN_DIAS_CON_PEDIDO) return null;
  const diaSemana = diaMasFrecuente(dias);
  const eseDia = dias.filter((p) => diaDeLaSemana(p.dia) === diaSemana);
  if (
    eseDia.length < MIN_PEDIDOS_MISMO_DIA ||
    eseDia.length / dias.length < PROPORCION_MINIMA
  ) {
    return null;
  }
  return {
    diaSemana,
    hora: medianaBaja(eseDia.map((p) => p.hora)),
    pedidosEseDia: eseDia.length,
    total: dias.length,
  };
}

/** Hora local desde la que sale la oferta ese día. */
export function horaDeOferta(habito: Habito): number {
  return Math.min(
    HORA_MAX_OFERTA,
    Math.max(HORA_MIN_OFERTA, habito.hora - HORAS_DE_ANTICIPO),
  );
}

/** Hoy es su día y ya pasó al menos una semana (sin perder la costumbre). */
export function tocaRecompraHabitual(
  habito: Habito,
  hoy: string,
  diasDesdeUltimo: number,
): boolean {
  return (
    diaDeLaSemana(hoy) === habito.diaSemana &&
    diasDesdeUltimo >= MIN_DIAS_DESDE_ULTIMO &&
    diasDesdeUltimo <= MAX_DIAS_DESDE_ULTIMO
  );
}

export interface RecompraHabitualDeHoy {
  tipo: 'recompra_habitual';
  /** Una por cliente y día: evita duplicados entre corridas. */
  clave: string;
  desdeHora: number;
}

/** La costumbre del cliente leída de sus pedidos, en hora de Bogotá. */
export function habitoDeCliente(cliente: ClienteHistorial): Habito | null {
  return habitoDe(
    cliente.pedidos.map((p) => ({
      dia: diaLocal(p.fecha),
      hora: horaLocal(p.fecha),
    })),
  );
}

/** Hoy le toca la recompra por costumbre: su día, a su hora. */
export function recompraHabitualDeHoy(
  cliente: ClienteHistorial,
  habito: Habito | null,
  hoy: string,
  dias: number,
): RecompraHabitualDeHoy | null {
  if (!habito || !tocaRecompraHabitual(habito, hoy, dias)) return null;
  return {
    tipo: 'recompra_habitual',
    clave: `habitual:${cliente.clienteId}:${hoy}`,
    desdeHora: horaDeOferta(habito),
  };
}

/** "pizza hawaiana personal": el ítem de mayor valor del pedido. */
export function productoPrincipal(
  items: {
    subtotal: number;
    producto: string | null;
    variante: string | null;
  }[],
): string | null {
  const principal = [...items].sort((a, b) => b.subtotal - a.subtotal)[0];
  if (!principal?.producto) return null;
  const variante = principal.variante?.trim() ?? '';
  return (
    /^(única?|)$/i.test(variante)
      ? principal.producto
      : `${principal.producto} ${variante}`
  ).toLowerCase();
}
