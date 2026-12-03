import {
  metodoPagoDe,
  modalidadDe,
  type EntradaCheckout,
} from './checkout-whatsapp';
import type { ModalidadPedido } from './conversaciones.tipos';

/**
 * Lo que el cliente dice fuera de turno en el checkout. El 2 dic 2026 un
 * "Transferencia" quedó en el apellido y un "Retiro" tocado en el paso del
 * nombre se ignoró.
 */

const FRASE_DE_PAGO =
  /\b(voy a )?(pago|pagar|pagare)?\s*(en|con|por)?\s*\b(efectivo|transferencia|tarjeta|nequi)\b/gi;
const SOLO_MODALIDAD =
  /^(a )?(domicilio|retiro|recoger|para recoger|paso a recoger|en el local|local|comer en el local)$/;

/** El texto sin la mención del método de pago. */
export function sinMetodoDePago(texto: string): string {
  return texto.replace(FRASE_DE_PAGO, ' ').replace(/\s+/g, ' ').trim();
}

/** true si el mensaje solo dice cómo va a pagar. */
export function soloDicePago(entrada: EntradaCheckout): boolean {
  return (
    entrada.tipo === 'texto' &&
    metodoPagoDe(entrada) !== null &&
    sinMetodoDePago(entrada.texto).replace(/[^\p{L}]/gu, '') === ''
  );
}

/** La modalidad que el cliente pide cambiar con un botón o con esa sola palabra. */
export function cambioDeModalidad(
  entrada: EntradaCheckout,
): ModalidadPedido | null {
  if (entrada.tipo === 'boton') return modalidadDe(entrada);
  if (entrada.tipo !== 'texto') return null;
  const limpio = entrada.texto
    .toLowerCase()
    .replace(/[^\p{L}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return SOLO_MODALIDAD.test(limpio) ? modalidadDe(entrada) : null;
}
