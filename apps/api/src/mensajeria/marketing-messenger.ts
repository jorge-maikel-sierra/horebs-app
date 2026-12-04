import type { ItemCarritoResuelto } from '../catalog/catalog.service';
import { MS_POR_DIA, MS_POR_SEGUNDO } from '../common/tiempo';
import type { BotonRespuesta } from './mensajes-interactivos';
import { pesos } from './resumen-pedido';

/**
 * Mensajes de marketing de Messenger (Marketing Messages API de Meta): lo
 * puro. El cliente acepta recibir ofertas con un botón que manda el bot
 * dentro de la ventana de 24 h; Meta responde con un token por persona, y
 * con ese token se le puede escribir después de las 24 h.
 */

export type EstadoSuscripcion = 'pendiente' | 'activa' | 'detenida';

/** Lo que el cliente ve en la tarjeta de suscripción (Meta permite hasta 65 caracteres). */
export const TITULO_SUSCRIPCION = 'Promos y novedades de Pizzería Horebs';

/** Meta deja pedir la suscripción con el mismo título una vez por semana. */
const DIAS_ENTRE_SOLICITUDES = 7;

/** Título y subtítulo de una tarjeta genérica: 80 caracteres cada uno. */
const LARGO_TARJETA = 80;

/** Antes de esto el número viene en segundos y no en milisegundos. */
const MS_MINIMO_PLAUSIBLE = 1e12;

const STOP = 'STOP NOTIFICATIONS';

export interface OptinMessenger {
  psid: string;
  estado: 'activa' | 'detenida';
  /** En una baja o reactivación Meta puede no mandarlo: se conserva el que había. */
  token: string | null;
  expira: Date | null;
}

interface EventoOptin {
  sender?: { id?: string };
  optin?: {
    type?: string;
    notification_messages_token?: string;
    token_expiry_timestamp?: number | string;
    notification_messages_status?: string;
  };
}

export interface PayloadOptins {
  object?: string;
  entry?: { id?: string; messaging?: EventoOptin[] }[];
}

export function fechaDeMeta(valor: number | string | undefined): Date | null {
  const n = Number(valor);
  if (!valor || !Number.isFinite(n) || n <= 0) return null;
  return new Date(n < MS_MINIMO_PLAUSIBLE ? n * MS_POR_SEGUNDO : n);
}

function optinDeEvento(evento: EventoOptin): OptinMessenger | null {
  const psid = evento.sender?.id;
  const optin = evento.optin;
  if (!psid || optin?.type !== 'notification_messages') return null;
  return {
    psid,
    estado: optin.notification_messages_status === STOP ? 'detenida' : 'activa',
    token: optin.notification_messages_token ?? null,
    expira: fechaDeMeta(optin.token_expiry_timestamp),
  };
}

/** Suscripciones, bajas y reactivaciones del webhook `messaging_optins` de la página. */
export function parsearOptins(
  payload: PayloadOptins,
  pageId?: string,
): OptinMessenger[] {
  if (payload?.object && payload.object !== 'page') return [];
  return (payload?.entry ?? []).flatMap((entry) => {
    if (pageId && entry?.id && entry.id !== pageId) return [];
    return (entry?.messaging ?? []).flatMap((e) => optinDeEvento(e) ?? []);
  });
}

/**
 * Se pide a quien nunca se le pidió o a quien no aceptó hace más de una
 * semana. Quien ya está suscrito o se dio de baja no se vuelve a molestar.
 */
export function puedePedirSuscripcion(
  fila: { estado: EstadoSuscripcion; solicitada_en: string | null } | null,
  ahora: Date,
): boolean {
  if (!fila) return true;
  if (fila.estado !== 'pendiente') return false;
  if (!fila.solicitada_en) return true;
  const transcurrido = ahora.getTime() - new Date(fila.solicitada_en).getTime();
  return transcurrido >= DIAS_ENTRE_SOLICITUDES * MS_POR_DIA;
}

/** El token sirve si la suscripción está activa y no venció. */
export function tokenVigente(
  fila: {
    estado: EstadoSuscripcion;
    token: string | null;
    token_expira: string | null;
  },
  ahora: Date,
): boolean {
  if (fila.estado !== 'activa' || !fila.token) return false;
  return !fila.token_expira || new Date(fila.token_expira) > ahora;
}

/** La tarjeta con el botón para aceptar las ofertas (Send API de la página). */
export function cuerpoSolicitudSuscripcion(
  psid: string,
): Record<string, unknown> {
  return {
    recipient: { id: psid },
    message: {
      attachment: {
        type: 'template',
        payload: {
          template_type: 'notification_messages',
          title: TITULO_SUSCRIPCION,
          payload: 'promos',
          notification_messages_timezone: 'America/Bogota',
          notification_messages_cta_text: 'GET_UPDATES',
        },
      },
    },
  };
}

function recortar(texto: string): string {
  return texto.length <= LARGO_TARJETA
    ? texto
    : `${texto.slice(0, LARGO_TARJETA - 1)}…`;
}

/** "2x Pizza Hawaiana (Mediana) · $70.000", recortado a lo que cabe en la tarjeta. */
export function subtituloLoMismo(items: ItemCarritoResuelto[]): string {
  const total = items.reduce((s, i) => s + i.precio * i.cantidad, 0);
  const lista = items
    .map(
      (i) =>
        `${i.cantidad}x ${i.productoNombre}${i.conTamanos ? ` (${i.varianteNombre})` : ''}`,
    )
    .join(', ');
  const sufijo = ` · ${pesos(total)}`;
  const espacio = LARGO_TARJETA - sufijo.length;
  const recortada =
    lista.length <= espacio ? lista : `${lista.slice(0, espacio - 1)}…`;
  return `${recortada}${sufijo}`;
}

/**
 * Envío por la Marketing Messages API (`act_<cuenta>/messages`): una tarjeta
 * con botones que vuelven como postback, igual que las respuestas rápidas.
 */
export function cuerpoMensajeMarketing(datos: {
  campanaId: string;
  token: string;
  titulo: string;
  subtitulo: string;
  botones: BotonRespuesta[];
}): Record<string, unknown> {
  return {
    message_id: datos.campanaId,
    messenger_delivery_data: { subscription_token: datos.token },
    message: {
      attachment: {
        type: 'template',
        payload: {
          template_type: 'generic',
          elements: [
            {
              title: recortar(datos.titulo),
              subtitle: recortar(datos.subtitulo),
              buttons: datos.botones.map((b) => ({
                type: 'postback',
                title: b.titulo,
                payload: b.id,
              })),
            },
          ],
        },
      },
    },
  };
}
