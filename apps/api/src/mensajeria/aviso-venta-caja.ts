import { TIEMPO_ENTREGA_APROX } from '../common/contacto';
import { idCortoPedido } from '../common/pedido-numero';

/**
 * Ventas de caja que vienen de un chat de WhatsApp. Las de mostrador o por
 * llamada no tienen chat al que avisar.
 */
const ORIGENES_CON_CHAT = new Set(['whatsapp', 'whatsapp_bot']);
const MODALIDADES_CON_AVISO = new Set(['domicilio', 'retiro']);

export interface VentaCajaParaAviso {
  id: string;
  modalidad: string;
  origen_venta: string | null;
}

export function debeAvisarVentaCaja(venta: VentaCajaParaAviso): boolean {
  return (
    ORIGENES_CON_CHAT.has(venta.origen_venta ?? '') &&
    MODALIDADES_CON_AVISO.has(venta.modalidad)
  );
}

/**
 * La caja registra la venta ya como entregada, así que no hay cambios de
 * estado que avisar después: este es el único mensaje que le llega.
 */
export function textoVentaCaja(venta: VentaCajaParaAviso): string {
  const numero = `*#${idCortoPedido(venta.id)}*`;
  return venta.modalidad === 'domicilio'
    ? `✅ ¡Quedó registrado tu pedido ${numero}! Ya lo estamos preparando y llega en ${TIEMPO_ENTREGA_APROX} 🛵`
    : `✅ ¡Quedó registrado tu pedido ${numero}! Ya lo estamos preparando y te esperamos para recogerlo 🍕`;
}
