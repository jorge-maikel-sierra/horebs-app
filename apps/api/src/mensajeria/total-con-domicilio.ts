import type { ItemCarritoResuelto } from '../catalog/catalog.service';
import { COSTO_DOMICILIO_DEFAULT } from '../common/costos';
import { normalizarConsulta } from './intenciones-whatsapp';
import { lineasDeCarrito } from './checkout-whatsapp';
import { pesos } from './resumen-pedido';

// "Cuanto es con el domicilio" a mitad del pedido (9 dic 2026): el bot mandó
// la lista de tamaños y el carrito volvió a empezar. La respuesta es el total
// de lo que ya lleva.
// El 13 y 14 dic 2026 "Cuanto es", "Cuanto es la cuenta" y "qué precio tiene la
// personal que te acabo de pedir" recibieron la lista de rangos, tres y cinco
// veces seguidas, y los clientes se fueron.
const PREGUNTA_TOTAL =
  /\bcon (el )?(domicilio|envio)\b|\b(en )?total\b|\ben todo\b|\btodo junto\b|\bcuanto (es|seria|serian|sale|salen|queda|quedan|llevo|pago|pagar|cobran|me cobran|me queda|me sale)\b|\bla cuenta\b|\bacabo de pedir\b|\b(precio|valor) (de )?(mi|el) pedido\b/;

export function pideTotalConDomicilio(texto: string): boolean {
  return PREGUNTA_TOTAL.test(normalizarConsulta(texto));
}

/** El total del carrito en curso con domicilio; null si el carrito está vacío. */
export function textoTotalConDomicilio(
  items: ItemCarritoResuelto[],
  conDomicilio: boolean,
): string | null {
  if (items.length === 0) return null;
  const subtotal = lineasDeCarrito(items).reduce(
    (suma, l) => suma + l.precioUnitario * l.cantidad,
    0,
  );
  const incluido = items.some((i) => i.domicilioIncluido);
  if (!conDomicilio || incluido) {
    return `Tu pedido va en *${pesos(subtotal)}*${incluido ? ' (el domicilio ya está incluido)' : ''} 🍕`;
  }
  return `Con el domicilio de ${pesos(COSTO_DOMICILIO_DEFAULT)}, tu pedido queda en *${pesos(subtotal + COSTO_DOMICILIO_DEFAULT)}* 🍕`;
}
