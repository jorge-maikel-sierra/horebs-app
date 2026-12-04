import { createHash } from 'crypto';
import { MS_POR_DIA, MS_POR_SEGUNDO } from '../common/tiempo';
import type { PedidoAdminDto } from '../admin/pedidos-admin.tipos';
import type { VentaCajaParaEvento } from './conversiones-caja';

const MONEDA = 'COP';
// Ventana de atribución por clic de Meta (7 días): un `ctwa_clid` más viejo ya
// no liga la venta al anuncio y le quita el envío con el teléfono cifrado.
const DIAS_VIGENCIA_CTWA = 7;
const LARGO_UUID_HEX = 32;
const FORMA_UUID = /^(.{8})(.{4})(.{4})(.{4})(.{12})$/;

/** Eventos del chat de WhatsApp que Meta acepta para anuncios Click-to-WhatsApp. */
export type EventoWhatsapp =
  | 'ViewContent'
  | 'AddToCart'
  | 'InitiateCheckout'
  | 'LeadSubmitted'
  | 'OrderCreated'
  | 'Purchase';

/** ¿El clic del anuncio todavía cuenta? Sin fecha (filas viejas) no cuenta. */
export function ctwaVigente(capturadoEn: string | null, ahora: Date): boolean {
  if (!capturadoEn) return false;
  const edad = ahora.getTime() - new Date(capturadoEn).getTime();
  return edad >= 0 && edad < DIAS_VIGENCIA_CTWA * MS_POR_DIA;
}

/**
 * Clave de idempotencia de los pasos del embudo: una por clic de anuncio. Si
 * el cliente vuelve por otro anuncio, cuenta de nuevo. Es un uuid porque
 * `eventos_meta_enviados.referencia_id` es uuid.
 */
export function claveCtwa(ctwaClid: string): string {
  const hash = createHash('sha256').update(`ctwa:${ctwaClid}`).digest('hex');
  return hash.slice(0, LARGO_UUID_HEX).replace(FORMA_UUID, '$1-$2-$3-$4-$5');
}

export function payloadEventoWhatsapp(datos: {
  evento: EventoWhatsapp;
  wabaId: string;
  ctwaClid: string;
  ahora: Date;
  valor?: number;
}): Record<string, unknown> {
  const evento: Record<string, unknown> = {
    event_name: datos.evento,
    event_time: Math.floor(datos.ahora.getTime() / MS_POR_SEGUNDO),
    action_source: 'business_messaging',
    messaging_channel: 'whatsapp',
    user_data: {
      whatsapp_business_account_id: datos.wabaId,
      ctwa_clid: datos.ctwaClid,
    },
  };
  if (datos.valor !== undefined) {
    evento.custom_data = { currency: MONEDA, value: datos.valor };
  }
  return evento;
}

/**
 * Pedido del bot entregado, en la forma de una venta de caja: así pasa por el
 * mismo camino (anuncio si llegó por uno y sigue vigente; si no, teléfono y
 * nombre cifrados).
 */
export function ventaDePedidoBot(pedido: PedidoAdminDto): VentaCajaParaEvento {
  return {
    pedidoId: pedido.id,
    total: pedido.total,
    modalidad: pedido.modalidad,
    origen: 'whatsapp_bot',
    creadoEn: new Date(pedido.created_at),
    cliente: {
      id: pedido.cliente.id,
      nombre: pedido.cliente.nombre,
      apellido: pedido.cliente.apellido,
      telefono: pedido.cliente.telefono,
      correo: pedido.cliente.correo,
    },
    items: pedido.items.map((i) => ({
      varianteId: i.variante_id,
      cantidad: i.cantidad,
    })),
  };
}
