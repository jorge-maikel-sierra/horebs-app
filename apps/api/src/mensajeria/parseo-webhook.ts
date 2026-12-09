import type { ItemCarritoResuelto } from '../catalog/catalog.service';
import {
  direccionDeUbicacion,
  esBotonCheckout,
  type EntradaCheckout,
} from './checkout-whatsapp';
import type { CanalMensajeria } from './conversaciones.service';
import type { EstadoWebhook } from './entregas-whatsapp';
import {
  parsearEcosHumanos,
  parsearMessengerOInstagram,
  parsearReferidosSociales,
  type EcoHumano,
  type MessengerWebhookPayload,
  type ReferidoSocial,
} from './parseo-webhook-social';

export {
  parsearEcosHumanos,
  parsearMessengerOInstagram,
  parsearReferidosSociales,
  type EcoHumano,
  type MessengerWebhookPayload,
  type ReferidoSocial,
};

export interface ProcedenciaAnuncio {
  esAnuncio: boolean;
  anuncioId?: string;
  fuente?: string;
  /** Id del clic (solo Click-to-WhatsApp) — lo necesita la API de conversiones. */
  ctwaClid?: string;
  /** Parámetro `ref` del anuncio o del enlace m.me / ig.me. */
  ref?: string;
  tituloAnuncio?: string;
}

export interface CarritoCatalogo {
  items: { varianteId: string; cantidad: number }[];
  nota: string | null;
}

export interface EventoEntrante {
  canal: CanalMensajeria;
  identificadorExterno: string; // wa_id de WhatsApp, o PSID/IGSID de Messenger/Instagram
  telefono: string | null; // solo WhatsApp expone el teléfono real
  texto: string;
  procedenciaAnuncio: ProcedenciaAnuncio | null;
  mensajeId: string | null; // wamid (WhatsApp) o mid (Messenger/Instagram)
  carrito?: CarritoCatalogo;
  entrada?: EntradaCheckout;
  media?: { id: string; tipo: TipoMedia };
}

const MAX_CANTIDAD_ITEM = 20;

interface WhatsappOrden {
  catalog_id?: string;
  text?: string;
  product_items?: {
    product_retailer_id?: string;
    quantity?: number;
  }[];
}

export function carritoDesdeOrden(orden: WhatsappOrden): CarritoCatalogo {
  const items = (orden.product_items ?? []).flatMap((item) => {
    if (!item.product_retailer_id) return [];
    const cantidad = Math.round(Number(item.quantity ?? 1)) || 1;
    return [
      {
        varianteId: item.product_retailer_id,
        cantidad: Math.min(Math.max(cantidad, 1), MAX_CANTIDAD_ITEM),
      },
    ];
  });
  return { items, nota: orden.text?.trim() || null };
}

export function textoCarritoCatalogo(
  disponibles: ItemCarritoResuelto[],
  noDisponibles: number,
  nota: string | null,
): string {
  if (disponibles.length === 0) {
    return 'Envié mi carrito del catálogo, pero ninguno de esos productos está disponible en este momento.';
  }
  const items = disponibles
    .map(
      (i) =>
        `${i.cantidad}x ${i.productoNombre}${i.conTamanos ? ` (${i.varianteNombre})` : ''}`,
    )
    .join(', ');
  return [
    `Envié mi carrito del catálogo: ${items}.`,
    noDisponibles > 0
      ? `(${noDisponibles} producto(s) del carrito ya no están disponibles.)`
      : null,
    nota ? `Nota: ${nota}` : null,
  ]
    .filter(Boolean)
    .join(' ');
}

export interface MetaReferral {
  source_id?: string;
  source_type?: string;
  ctwa_clid?: string;
  /** Click-to-WhatsApp: el título del anuncio. */
  headline?: string;
  source?: string;
  ad_id?: string;
  ref?: string;
  type?: string;
  ads_context_data?: { ad_title?: string; post_id?: string };
}

export interface WhatsappMensaje {
  type: string;
  /** Falta cuando el cliente usa nombre de usuario y no comparte el número. */
  from?: string;
  /** BSUID: siempre viene (ver id-whatsapp.ts). */
  from_user_id?: string;
  id?: string;
  text?: { body?: string };
  referral?: MetaReferral;
  interactive?: {
    type: string;
    button_reply?: { id: string; title: string };
    list_reply?: { id: string; title: string };
  };
  /** Botón de respuesta rápida de una plantilla. */
  button?: { payload?: string; text?: string };
  order?: WhatsappOrden;
  location?: {
    latitude: number;
    longitude: number;
    name?: string;
    address?: string;
  };
  image?: { id: string; caption?: string };
  document?: { id: string; filename?: string; caption?: string };
  audio?: { id: string; voice?: boolean };
  video?: { id: string; caption?: string };
  sticker?: { id: string };
}

export type TipoMedia = 'imagen' | 'documento' | 'audio' | 'video' | 'sticker';

interface MediaWhatsapp {
  id: string;
  tipo: TipoMedia;
  texto: string;
}

function conDetalle(etiqueta: string, detalle?: string): string {
  const limpio = detalle?.trim();
  return limpio ? `${etiqueta}: ${limpio}` : etiqueta;
}

const MEDIA_POR_TIPO = new Map<
  string,
  (m: WhatsappMensaje) => MediaWhatsapp | null
>([
  [
    'image',
    ({ image }) =>
      image
        ? {
            id: image.id,
            tipo: 'imagen',
            texto: conDetalle('📎 Imagen', image.caption),
          }
        : null,
  ],
  [
    'document',
    ({ document }) =>
      document
        ? {
            id: document.id,
            tipo: 'documento',
            texto: conDetalle('📎 Documento', document.filename),
          }
        : null,
  ],
  [
    'audio',
    ({ audio }) =>
      audio ? { id: audio.id, tipo: 'audio', texto: '🎤 Nota de voz' } : null,
  ],
  [
    'video',
    ({ video }) =>
      video
        ? {
            id: video.id,
            tipo: 'video',
            texto: conDetalle('🎬 Video', video.caption),
          }
        : null,
  ],
  [
    'sticker',
    ({ sticker }) =>
      sticker ? { id: sticker.id, tipo: 'sticker', texto: '🩷 Sticker' } : null,
  ],
]);

export function mediaDe(mensaje: WhatsappMensaje): MediaWhatsapp | null {
  return MEDIA_POR_TIPO.get(mensaje.type)?.(mensaje) ?? null;
}

/** Botón de una plantilla: llega como type 'button' con el payload que se mandó. */
function botonDePlantilla(
  mensaje: WhatsappMensaje,
): { id: string; title: string } | undefined {
  if (mensaje.type !== 'button' || !mensaje.button?.payload) return undefined;
  return {
    id: mensaje.button.payload,
    title: mensaje.button.text ?? mensaje.button.payload,
  };
}

export function entradaCheckoutDe(
  mensaje: WhatsappMensaje,
): { entrada: EntradaCheckout; texto: string } | null {
  const boton =
    mensaje.type === 'interactive'
      ? mensaje.interactive?.type === 'button_reply'
        ? mensaje.interactive.button_reply
        : mensaje.interactive?.type === 'list_reply'
          ? mensaje.interactive.list_reply
          : undefined
      : botonDePlantilla(mensaje);
  if (boton && esBotonCheckout(boton.id)) {
    return { entrada: { tipo: 'boton', id: boton.id }, texto: boton.title };
  }
  if (mensaje.type === 'location' && mensaje.location) {
    const ubicacion = {
      tipo: 'ubicacion' as const,
      latitud: mensaje.location.latitude,
      longitud: mensaje.location.longitude,
      direccion: mensaje.location.address,
      nombre: mensaje.location.name,
    };
    return {
      entrada: ubicacion,
      texto: `Ubicación compartida: ${direccionDeUbicacion(ubicacion)}`,
    };
  }
  return null;
}

export interface WhatsappWebhookPayload {
  entry?: {
    changes?: {
      value?: {
        messages?: WhatsappMensaje[];
        /** Entregas de lo que mandó el bot: ver entregas-whatsapp.ts. */
        statuses?: EstadoWebhook[];
      };
    }[];
  }[];
}

function textoWhatsapp(mensaje: WhatsappMensaje): string | null {
  if (mensaje.type === 'text') return mensaje.text?.body ?? '';
  if (mensaje.type === 'button') return mensaje.button?.text ?? null;
  return textoInteractivo(mensaje);
}

function textoInteractivo(mensaje: WhatsappMensaje): string | null {
  if (
    mensaje.type === 'interactive' &&
    mensaje.interactive?.type === 'button_reply'
  ) {
    return textoBotonPedir(mensaje.interactive.button_reply?.id ?? '');
  }
  return null;
}

function textoBotonPedir(id: string): string | null {
  const nombreProducto = id.startsWith('pedir:')
    ? id.slice('pedir:'.length)
    : null;
  return nombreProducto ? `Quiero pedir ${nombreProducto}` : null;
}

function procedenciaWhatsapp(
  mensaje: WhatsappMensaje,
): ProcedenciaAnuncio | null {
  const referral = mensaje.referral;
  if (!referral) return null;
  return {
    esAnuncio: true,
    anuncioId: referral.source_id ?? referral.ctwa_clid,
    fuente: referral.source_type ?? 'ad',
    ctwaClid: referral.ctwa_clid,
    tituloAnuncio: referral.headline,
  };
}

function contenidoWhatsapp(mensaje: WhatsappMensaje): {
  carrito: CarritoCatalogo | undefined;
  checkout: ReturnType<typeof entradaCheckoutDe>;
  media: ReturnType<typeof mediaDe>;
  texto: string | null;
} {
  const carrito =
    mensaje.type === 'order' && mensaje.order
      ? carritoDesdeOrden(mensaje.order)
      : undefined;
  if (carrito) return { carrito, checkout: null, media: null, texto: '' };
  const checkout = entradaCheckoutDe(mensaje);
  const media = checkout ? null : mediaDe(mensaje);
  const texto = checkout?.texto ?? media?.texto ?? textoWhatsapp(mensaje);
  return { carrito, checkout, media, texto };
}

function eventoWhatsapp(mensaje: WhatsappMensaje): EventoEntrante | null {
  const { carrito, checkout, media, texto } = contenidoWhatsapp(mensaje);
  const identificador = mensaje.from ?? mensaje.from_user_id;
  if (texto === null || !identificador) return null;
  return {
    canal: 'whatsapp',
    identificadorExterno: identificador,
    telefono: mensaje.from ?? null,
    texto,
    procedenciaAnuncio: procedenciaWhatsapp(mensaje),
    mensajeId: mensaje.id ?? null,
    carrito,
    entrada: checkout?.entrada,
    media: media ? { id: media.id, tipo: media.tipo } : undefined,
  };
}

export function parsearWhatsapp(
  payload: WhatsappWebhookPayload,
): EventoEntrante[] {
  const mensajes = (payload?.entry ?? []).flatMap((entry) =>
    (entry?.changes ?? []).flatMap((change) => change?.value?.messages ?? []),
  );
  return mensajes.flatMap((mensaje) => eventoWhatsapp(mensaje) ?? []);
}
