import { estadoAtencion } from '../common/horario';
import { MS_POR_HORA, MS_POR_MINUTO } from '../common/tiempo';
import type { AvisoPush } from '../push/push.tipos';
import { nombreCanalSocial } from './aviso-equipo.service';
import type { CanalMensajeria, CheckoutWhatsapp } from './conversaciones.tipos';

/**
 * Chats que llegaron por un anuncio y se quedaron con el pedido a medias:
 * cada uno costó plata de pauta, así que pasados 10 minutos sin que el
 * cliente escriba se le avisa al equipo para que una persona lo retome
 * (propuesta de ventas aprobada por el dueño, 4 dic 2026). Al cliente no le
 * llega nada nuevo: eso ya lo hace el recordatorio automático. Si la persona
 * le escribe desde el panel, el chat pasa a `derivado` y el bot deja de
 * mandarle seguimiento, así no le hablan los dos encima.
 */
export const MINUTOS_A_MEDIO_PEDIDO = 10;
// Un pedido que quedó a medias hace horas ya no se rescata con un aviso.
const HORAS_MAX_A_MEDIO_PEDIDO = 2;
// Un aviso por pedido: dentro de este plazo no se repite aunque el cliente
// vuelva a escribir y se vuelva a quedar callado.
export const HORAS_ENTRE_AVISOS = 6;

// Meta marca el referral de un anuncio con 'ADS' en Messenger e Instagram y
// con 'ad' en WhatsApp (valores vistos en conversaciones_bot, dic 2026).
const FUENTES_ANUNCIO = new Set(['ads', 'ad']);

export interface CandidataMedioPedido {
  id: string;
  canal: CanalMensajeria;
  identificador_externo: string;
  telefono: string | null;
  ultima_interaccion: string;
  origen_fuente: string | null;
  ultimo_origen_fuente: string | null;
  checkout: CheckoutWhatsapp | null;
  aviso_medio_pedido_en: string | null;
}

export const COLUMNAS_MEDIO_PEDIDO =
  'id, canal, identificador_externo, telefono, ultima_interaccion, origen_fuente, ultimo_origen_fuente, checkout, aviso_medio_pedido_en';

/** Rango de `ultima_interaccion` de los chats a los que ya toca avisar. */
export function ventanaMedioPedido(ahora: Date): {
  desde: string;
  hasta: string;
} {
  return {
    desde: new Date(
      ahora.getTime() - HORAS_MAX_A_MEDIO_PEDIDO * MS_POR_HORA,
    ).toISOString(),
    hasta: new Date(
      ahora.getTime() - MINUTOS_A_MEDIO_PEDIDO * MS_POR_MINUTO,
    ).toISOString(),
  };
}

/** Solo con el local abierto (4 a 11 p. m.): antes no hay quién lo retome. */
export function tocaAvisarMedioPedido(ahora: Date): boolean {
  return estadoAtencion(ahora) === 'abierto';
}

export function vinoDeAnuncio(c: CandidataMedioPedido): boolean {
  return [c.ultimo_origen_fuente, c.origen_fuente].some(
    (f) => f !== null && FUENTES_ANUNCIO.has(f.toLowerCase()),
  );
}

/**
 * Del anuncio, sin aviso en las últimas horas y con el checkout sin pausar
 * (pausado = una persona ya intervino).
 */
export function hayQueAvisar(c: CandidataMedioPedido, ahora: Date): boolean {
  if (!vinoDeAnuncio(c) || c.checkout?.pausado) return false;
  if (!c.aviso_medio_pedido_en) return true;
  const desdeAviso = ahora.getTime() - Date.parse(c.aviso_medio_pedido_en);
  return desdeAviso >= HORAS_ENTRE_AVISOS * MS_POR_HORA;
}

export function minutosCallado(c: CandidataMedioPedido, ahora: Date): number {
  return Math.floor(
    (ahora.getTime() - Date.parse(c.ultima_interaccion)) / MS_POR_MINUTO,
  );
}

export function motivoMedioPedido(minutos: number): string {
  return `Llegó por un anuncio y lleva ${minutos} minutos con el pedido a medias: escríbele desde el panel para cerrarlo (al escribirle, el bot se calla)`;
}

/** Notificación del panel /admin/seguimiento (mismo chat, misma etiqueta). */
export function pushMedioPedido(
  c: CandidataMedioPedido,
  minutos: number,
): AvisoPush {
  const canal = nombreCanalSocial(c.canal);
  const quien =
    c.canal === 'whatsapp'
      ? `+${c.identificador_externo}`
      : `Cliente de ${canal}`;
  return {
    titulo: `Pedido a medias: ${quien} (${canal})`,
    cuerpo: `Llegó por un anuncio y lleva ${minutos} min sin escribir. Retómalo.`,
    etiqueta: `chat-${c.id}`,
    url: '/admin/seguimiento',
  };
}
