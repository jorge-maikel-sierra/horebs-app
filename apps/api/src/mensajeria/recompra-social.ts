import { MS_POR_HORA } from '../common/tiempo';
import type { BotonRespuesta } from './mensajes-interactivos';
import { BOTON_SOCIAL } from './opciones-social';

/** Un pedido de la misma noche sigue en curso: no se le ofrece otro. */
const HORAS_SIN_OFRECER = 6;

/** "¿Te mando lo mismo de la última vez?" en Messenger: el botón arma el carrito con su último pedido. */
export const BOTONES_LO_MISMO_SOCIAL: BotonRespuesta[] = [
  { id: BOTON_SOCIAL.repetir, titulo: '🔁 Sí, lo mismo' },
  { id: BOTON_SOCIAL.menu, titulo: '🍕 Ver menú' },
  { id: BOTON_SOCIAL.humano, titulo: '💬 Una persona' },
];

/**
 * Al saludar en Messenger se ofrece repetir el último pedido de ese chat,
 * salvo que sea de las últimas horas (está en camino o acaba de llegar).
 */
export function puedeOfrecerLoMismo(
  ultimoPedido: Date | null,
  ahora: Date,
): boolean {
  if (!ultimoPedido) return false;
  return (
    ahora.getTime() - ultimoPedido.getTime() >= HORAS_SIN_OFRECER * MS_POR_HORA
  );
}
