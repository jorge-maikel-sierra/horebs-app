import { fechaBogota } from '../common/horario';
import { DIAS_POR_SEMANA, LARGO_FECHA, MS_POR_DIA } from '../common/tiempo';
import { waIdColombia } from '../mensajeria/conversiones-meta.service';
import type { FilaCreativo } from './anuncios-gasto';

/**
 * Embudo semanal de los chats que llegaron por un anuncio: chat → carrito →
 * pedido → entregado, por canal y por anuncio. Puro, sin Nest.
 *
 * Cada chat cuenta en la semana (lunes a domingo, Bogotá) en que llegó por
 * el anuncio, y de ahí se sigue: el carrito y los pedidos que hizo después
 * suman a esa misma semana aunque caigan en la siguiente. Así cada fila es
 * un embudo cerrado y los pasos nunca suman más que el anterior.
 */
export const SEMANAS_TABLERO = 8;
/** Un carrito o pedido cuenta para el anuncio hasta 7 días después del clic (lo que dura el ctwa_clid). */
const VENTANA_MS = DIAS_POR_SEMANA * MS_POR_DIA;
const DIA_DOMINGO = 6;
const DIGITOS_ID_CORTO = 6;

export interface FilaChatAnuncio {
  id: string;
  canal: string;
  identificador_externo: string;
  origen_anuncio_id: string;
  origen_titulo: string | null;
  origen_capturado_en: string;
  carrito_en: string | null;
}

export interface FilaPedidoAnuncio {
  id: string;
  conversacion_id: string | null;
  origen_anuncio_id: string;
  estado: string;
  total: number | string;
  created_at: string;
  clientes: { telefono: string | null } | null;
}

export interface FilaGastoSemana {
  fecha: string;
  anuncio_id: string;
  gasto: number | string;
}

export interface EtapasDto {
  chats: number;
  carritos: number;
  /** Chats que terminaron en al menos un pedido no cancelado. */
  pedidos: number;
  entregados: number;
  /** Suma de los pedidos no cancelados de esos chats, en pesos. */
  ventas: number;
}

export interface CanalSemanaDto extends EtapasDto {
  canal: string;
}

export interface AnuncioSemanaDto extends EtapasDto {
  anuncio_id: string;
  nombre: string;
  canales: string[];
  gasto: number;
  /** Gasto entre chats con pedido; null sin pedidos o sin gasto sincronizado. */
  costo_por_pedido: number | null;
}

export interface SemanaDto {
  /** Lunes `AAAA-MM-DD`. */
  inicio: string;
  /** Domingo `AAAA-MM-DD`. */
  fin: string;
  total: EtapasDto;
  canales: CanalSemanaDto[];
  anuncios: AnuncioSemanaDto[];
  /** Todo el gasto de Meta de la semana, también el de anuncios sin chats. */
  gasto: number;
}

interface ResultadoChat {
  carrito: boolean;
  pedido: boolean;
  entregado: boolean;
  ventas: number;
}

function sumarDias(fecha: string, dias: number): string {
  const d = new Date(`${fecha}T12:00:00Z`);
  return new Date(d.getTime() + dias * MS_POR_DIA)
    .toISOString()
    .slice(0, LARGO_FECHA);
}

/** Lunes de la semana de `fecha` (`AAAA-MM-DD`). */
export function lunesDe(fecha: string): string {
  const dia = new Date(`${fecha}T12:00:00Z`).getUTCDay();
  return sumarDias(fecha, dia === 0 ? -DIA_DOMINGO : 1 - dia);
}

/** Lunes de la semana más vieja del tablero, contando la actual. */
export function inicioTablero(
  semanas: number = SEMANAS_TABLERO,
  ahora: Date = new Date(),
): string {
  return sumarDias(
    lunesDe(fechaBogota(ahora)),
    -DIAS_POR_SEMANA * (semanas - 1),
  );
}

function etapasVacias(): EtapasDto {
  return { chats: 0, carritos: 0, pedidos: 0, entregados: 0, ventas: 0 };
}

function sumar(e: EtapasDto, r: ResultadoChat): void {
  e.chats += 1;
  e.carritos += r.carrito ? 1 : 0;
  e.pedidos += r.pedido ? 1 : 0;
  e.entregados += r.entregado ? 1 : 0;
  e.ventas += r.ventas;
}

function dentroDeVentana(fecha: string | null, desde: string): boolean {
  if (!fecha) return false;
  const t = Date.parse(fecha);
  const d = Date.parse(desde);
  return t >= d && t < d + VENTANA_MS;
}

/**
 * Pedidos de cada chat: los del bot por `conversacion_id`; las ventas de
 * caja ligadas por teléfono no lo tienen, y se juntan por wa_id y anuncio.
 */
export function pedidosPorChat(
  chats: FilaChatAnuncio[],
  pedidos: FilaPedidoAnuncio[],
): Map<string, FilaPedidoAnuncio[]> {
  const porWa = new Map<string, string>();
  for (const c of chats) {
    if (c.canal === 'whatsapp') {
      porWa.set(`${c.identificador_externo}|${c.origen_anuncio_id}`, c.id);
    }
  }
  const resultado = new Map<string, FilaPedidoAnuncio[]>();
  for (const p of pedidos) {
    const wa = waIdColombia(p.clientes?.telefono);
    const chat =
      p.conversacion_id ??
      (wa ? porWa.get(`${wa}|${p.origen_anuncio_id}`) : undefined);
    if (!chat) continue;
    resultado.set(chat, [...(resultado.get(chat) ?? []), p]);
  }
  return resultado;
}

function resultadoChat(
  chat: FilaChatAnuncio,
  pedidos: FilaPedidoAnuncio[],
): ResultadoChat {
  const validos = pedidos.filter(
    (p) =>
      p.estado !== 'cancelado' &&
      dentroDeVentana(p.created_at, chat.origen_capturado_en),
  );
  const pedido = validos.length > 0;
  return {
    carrito:
      pedido || dentroDeVentana(chat.carrito_en, chat.origen_capturado_en),
    pedido,
    entregado: validos.some((p) => p.estado === 'entregado'),
    ventas: validos.reduce((s, p) => s + Number(p.total), 0),
  };
}

export interface DatosSemanas {
  chats: FilaChatAnuncio[];
  pedidos: FilaPedidoAnuncio[];
  gasto: FilaGastoSemana[];
  creativos: FilaCreativo[];
}

interface Acumulado {
  total: EtapasDto;
  canales: Map<string, EtapasDto>;
  anuncios: Map<string, EtapasDto & { canales: Set<string> }>;
  gastoPorAnuncio: Map<string, number>;
  gasto: number;
}

function acumuladoVacio(): Acumulado {
  return {
    total: etapasVacias(),
    canales: new Map(),
    anuncios: new Map(),
    gastoPorAnuncio: new Map(),
    gasto: 0,
  };
}

function semanaDe(semanas: Map<string, Acumulado>, fecha: string): Acumulado {
  const lunes = lunesDe(fecha);
  const s = semanas.get(lunes) ?? acumuladoVacio();
  semanas.set(lunes, s);
  return s;
}

function acumularChats(semanas: Map<string, Acumulado>, d: DatosSemanas): void {
  const porChat = pedidosPorChat(d.chats, d.pedidos);
  for (const c of d.chats) {
    const s = semanaDe(semanas, fechaBogota(new Date(c.origen_capturado_en)));
    const r = resultadoChat(c, porChat.get(c.id) ?? []);
    sumar(s.total, r);
    const canal = s.canales.get(c.canal) ?? etapasVacias();
    s.canales.set(c.canal, canal);
    sumar(canal, r);
    const anuncio = s.anuncios.get(c.origen_anuncio_id) ?? {
      ...etapasVacias(),
      canales: new Set<string>(),
    };
    s.anuncios.set(c.origen_anuncio_id, anuncio);
    anuncio.canales.add(c.canal);
    sumar(anuncio, r);
  }
}

function acumularGasto(
  semanas: Map<string, Acumulado>,
  gasto: FilaGastoSemana[],
): void {
  for (const g of gasto) {
    const s = semanaDe(semanas, g.fecha);
    const valor = Number(g.gasto);
    s.gasto += valor;
    s.gastoPorAnuncio.set(
      g.anuncio_id,
      (s.gastoPorAnuncio.get(g.anuncio_id) ?? 0) + valor,
    );
  }
}

function nombreAnuncio(
  id: string,
  creativos: Map<string, string | null>,
  titulos: Map<string, string>,
): string {
  return (
    creativos.get(id) ??
    titulos.get(id) ??
    `Anuncio …${id.slice(-DIGITOS_ID_CORTO)}`
  );
}

function anunciosDeSemana(
  s: Acumulado,
  nombres: (id: string) => string,
): AnuncioSemanaDto[] {
  const ids = new Set([...s.anuncios.keys(), ...s.gastoPorAnuncio.keys()]);
  return [...ids]
    .map((id) => {
      const a = s.anuncios.get(id);
      const gasto = Math.round(s.gastoPorAnuncio.get(id) ?? 0);
      const etapas = a ?? etapasVacias();
      return {
        anuncio_id: id,
        nombre: nombres(id),
        canales: a ? [...a.canales].sort() : [],
        chats: etapas.chats,
        carritos: etapas.carritos,
        pedidos: etapas.pedidos,
        entregados: etapas.entregados,
        ventas: etapas.ventas,
        gasto,
        costo_por_pedido:
          etapas.pedidos > 0 && gasto > 0
            ? Math.round(gasto / etapas.pedidos)
            : null,
      };
    })
    .filter((a) => a.chats > 0 || a.gasto > 0)
    .sort((a, b) => b.ventas - a.ventas || b.chats - a.chats);
}

/** Las `semanas` desde `inicio` (un lunes), de la más reciente a la más vieja. */
export function tableroSemanal(
  inicio: string,
  semanas: number,
  d: DatosSemanas,
): SemanaDto[] {
  const acumulado = new Map<string, Acumulado>();
  acumularChats(acumulado, d);
  acumularGasto(acumulado, d.gasto);
  const creativos = new Map(d.creativos.map((c) => [c.anuncio_id, c.nombre]));
  const titulos = new Map<string, string>();
  for (const c of d.chats) {
    if (c.origen_titulo) titulos.set(c.origen_anuncio_id, c.origen_titulo);
  }
  const nombres = (id: string): string => nombreAnuncio(id, creativos, titulos);
  return Array.from({ length: semanas }, (_, i) => {
    const lunes = sumarDias(inicio, DIAS_POR_SEMANA * (semanas - 1 - i));
    const s = acumulado.get(lunes) ?? acumuladoVacio();
    return {
      inicio: lunes,
      fin: sumarDias(lunes, DIA_DOMINGO),
      total: s.total,
      canales: [...s.canales.entries()]
        .map(([canal, e]) => ({ canal, ...e }))
        .sort((a, b) => b.chats - a.chats),
      anuncios: anunciosDeSemana(s, nombres),
      gasto: Math.round(s.gasto),
    };
  });
}
