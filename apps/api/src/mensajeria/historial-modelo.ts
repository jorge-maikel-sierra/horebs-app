import type { MensajeConversacion } from './conversaciones.tipos';

const MAX_MENSAJES = 12;
const MAX_LARGO_MENSAJE = 300;

/**
 * La sesión del modelo se reinicia tras una respuesta fija o una persona del
 * equipo: sin lo ya hablado preguntaba "¿de qué ciudad?" o "¿tallas de ropa?".
 */
export function entradaConHistorial(
  mensajes: Pick<MensajeConversacion, 'direccion' | 'texto'>[],
  actual: string,
): string {
  const ultimo = mensajes.at(-1);
  const previos = (
    ultimo?.direccion === 'entrante' ? mensajes.slice(0, -1) : mensajes
  ).slice(-MAX_MENSAJES);
  if (previos.length === 0) return actual;
  const lineas = previos.map(
    (m) =>
      `${m.direccion === 'entrante' ? 'Cliente' : 'Pizzería'}: ${m.texto.slice(0, MAX_LARGO_MENSAJE)}`,
  );
  return `Esto es lo ya hablado en este chat (solo contexto, no lo repitas):\n${lineas.join('\n')}\n\nMensaje actual del cliente:\n${actual}`;
}
