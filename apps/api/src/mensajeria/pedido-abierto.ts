import type { CheckoutWhatsapp } from './conversaciones.tipos';
import type { BotonRespuesta } from './mensajes-interactivos';
import { BOTON_SOCIAL } from './opciones-social';
import { normalizarConsulta } from './intenciones-whatsapp';
import { idCortoPedido } from '../common/pedido-numero';
import { pesos } from './resumen-pedido';
import type { PedidoDeConversacion } from '../pedidos/pedidos.tipos';

/**
 * Cómo entender al cliente de Messenger e Instagram cuando ya tiene un pedido
 * armándose. Sale de la conversación del 27 nov 2026 (plan de actualizaciones
 * del bot, fase 2): "¿No son 45 mil???" recibió "¿Para cuándo lo quieres?" y
 * un "Listo" al "¿algo más?" se tomó como despedida.
 */

// Pregunta por el valor o el contenido del pedido que va armado.
const DUDA_DEL_PEDIDO =
  /\b(no (son|era|eran|es|seria|serian)|cuanto (es|son|seria|serian|sale|queda|quedo|va|me (sale|queda|quedo))|en cuanto (sale|queda|quedo|va)|el total|equivoc\w*|me (cobr\w*)|cobrando)\b/;
// Estas preguntas tienen su propia respuesta fija aunque digan "cuánto es".
const OTRA_PREGUNTA =
  /\b(domicilio|envio|porcion\w*|tamanos?|horario|abren|cierran|demora\w*|tarda\w*|tiempo|direccion|ubicad\w*|ubicacion|nequi|transfer\w*|whatsapp|descuento|adicional\w*)\b/;

/** "¿No son 45 mil?", "¿cuánto es todo?", "me están cobrando de más". */
export function esDudaDelPedido(texto: string): boolean {
  const t = normalizarConsulta(texto);
  return DUDA_DEL_PEDIDO.test(t) && !OTRA_PREGUNTA.test(t);
}

/** Con dos dudas en el mismo paso sin avanzar, el bot está en un bucle: pasa a una persona. */
export const MAX_DUDAS_POR_PASO = 2;

/** Suma la duda al paso en curso; si el cliente ya avanzó, empieza de nuevo. */
export function contarDuda(checkout: CheckoutWhatsapp): number {
  const veces =
    checkout.dudas?.paso === checkout.paso ? checkout.dudas.veces + 1 : 1;
  checkout.dudas = { paso: checkout.paso, veces };
  return veces;
}

export const BOTONES_DUDA: BotonRespuesta[] = [
  { id: BOTON_SOCIAL.corregir, titulo: '✏️ Corregir pedido' },
  { id: BOTON_SOCIAL.humano, titulo: '💬 Una persona' },
];

export function textoDuda(resumen: string): string {
  return `Así va tu pedido 👇\n${resumen}\n\nSi algo no cuadra, toca "Corregir pedido" y lo armamos de nuevo, o habla con una persona del equipo.`;
}

export const TEXTO_PEDIDO_CORREGIDO =
  'Listo, borré ese pedido 🗑️ Armémoslo de nuevo, elige lo que quieres 👇';

export type RespuestaCorta = 'seguir' | 'agregar';

const CIERRE =
  /^(no|nop|nope|no gracias|nada mas|no nada mas|eso es todo|eso seria todo|asi esta bien|asi|listo|listo gracias|ya|ya esta|ok|okey|oki|vale|dale|perfecto|bueno|seguir|continuar)( gracias| nada mas| por ahora)?[.!]*$/;
const AFIRMACION =
  /^(si|sii|sip|claro|si claro|si por favor|si porfa|si quiero|otra|otro|algo mas)[.!]*$/;

/**
 * "Listo", "no" o "sí" a secas. Con un pedido abierto no son una despedida:
 * "listo" y "no" siguen el pedido y "sí" agrega algo más.
 */
export function respuestaCortaConPedido(texto: string): RespuestaCorta | null {
  const t = normalizarConsulta(texto);
  if (CIERRE.test(t)) return 'seguir';
  return AFIRMACION.test(t) ? 'agregar' : null;
}

/**
 * El pedido de esta noche al que todavía se le puede preguntar el valor: no
 * cancelado y sin entregar (la venta de caja nace entregada, así que cuenta).
 */
export function pedidoConValorVigente(
  pedido: PedidoDeConversacion | null,
): pedido is PedidoDeConversacion {
  if (!pedido || pedido.estado === 'cancelado') return false;
  return pedido.estado !== 'entregado' || pedido.canal === 'pos';
}

/**
 * "Me están diciendo que te iba a pagar 30.000 con el domicilio" justo después
 * de pedir (8 dic 2026): recibió la tarjeta de una Hawaiana mediana de $40.000.
 * Se contesta con el total real del pedido.
 */
export function textoTotalPedido(pedido: PedidoDeConversacion): string {
  const domicilio =
    pedido.modalidad === 'domicilio' ? ', con el domicilio incluido' : '';
  return `Tu pedido *#${idCortoPedido(pedido.id)}* es por *${pesos(Number(pedido.total))}*${domicilio} ✅`;
}
