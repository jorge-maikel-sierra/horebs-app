import { BOTON } from './checkout-whatsapp';
import type { BotonRespuesta } from './mensajes-interactivos';
import type { MensajeConversacion } from './conversaciones.tipos';

/**
 * El recordatorio del carrito abandonado (seguimiento.service.ts). El 6 dic
 * 2026 salió 5 veces con un texto genérico y solo volvió una clienta; además
 * le llegó a quien ya se había despedido después de que una persona del
 * equipo le dijo que el combo no estaba.
 */

export const TEXTO_RECORDATORIO_GENERICO =
  '¡Hola! 🍕 Vimos que estabas armando algo con nosotros y quedó ahí colgado. ¿Sigues interesado? Escríbenos y seguimos donde quedamos.';

// "¡Anotado! 🍕\n• 1x Pizza Hawaiana (Grande)\n¿Quieres agregar…"
const LINEA_ANOTADA = /^• (\d+x .+)$/m;
const INICIO_ANOTADO = '¡Anotado!';

/** Con lo que dejó en el carrito, si el bot se lo anotó; si no, el genérico. */
export function textoRecordatorio(mensajes: MensajeConversacion[]): string {
  const anotado = [...mensajes]
    .reverse()
    .find(
      (m) =>
        m.direccion === 'saliente_bot' && m.texto.startsWith(INICIO_ANOTADO),
    );
  const linea = anotado?.texto.match(LINEA_ANOTADA)?.[1];
  if (!linea) return TEXTO_RECORDATORIO_GENERICO;
  return `¡Hola! 🍕 Tu pedido de ${linea} quedó a medio camino. ¿Lo terminamos?`;
}

/** Una persona del equipo escribió en el chat: el recordatorio automático sobra. */
export function intervinoElEquipo(mensajes: MensajeConversacion[]): boolean {
  return mensajes.some((m) => m.direccion === 'saliente_humano');
}

/** Un solo toque retoma el pedido donde quedó (ver `retomar` en el checkout). */
export const BOTON_RETOMAR: BotonRespuesta = {
  id: BOTON.retomar,
  titulo: 'Sí, termínalo',
};
