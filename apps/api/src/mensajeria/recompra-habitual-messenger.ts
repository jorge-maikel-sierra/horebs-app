import type { ItemCarritoResuelto } from '../catalog/catalog.service';
import { dentroDeLaVentana } from './avisos-pedido';
import { listaItems } from './checkout-whatsapp';
import { diaLocal, diasEntre, horaLocal } from './fechas-bogota';
import {
  habitoDe,
  horaDeOferta,
  tocaRecompraHabitual,
} from './recompra-habitual';
import { pesos } from './resumen-pedido';

/**
 * La recompra por costumbre llevada a Messenger: la misma regla que en
 * WhatsApp (su día, una hora antes de su hora), pero sin plantillas. Meta
 * solo deja escribirle a quien escribió en las últimas 24 h, así que sale si
 * la ventana sigue abierta a esa hora o si el cliente aceptó los mensajes de
 * marketing (marketing-messenger.ts).
 */

export interface CandidatoHabitualMessenger {
  /** Pedidos del cliente (todos los canales, sin cancelados). */
  pedidos: Date[];
  /** Último mensaje del cliente en el chat de Messenger. */
  ultimaInteraccion: Date;
  /** Aceptó los mensajes de marketing: se le escribe aunque la ventana esté cerrada. */
  suscrito?: boolean;
}

/** ¿Le toca ahora "¿lo mismo de siempre?" por Messenger? */
export function tocaHabitualMessenger(
  candidato: CandidatoHabitualMessenger,
  ahora: Date,
): boolean {
  const alcanzable =
    candidato.suscrito || dentroDeLaVentana(candidato.ultimaInteraccion, ahora);
  if (!alcanzable) return false;
  if (candidato.pedidos.length === 0) return false;
  const habito = habitoDe(
    candidato.pedidos.map((f) => ({ dia: diaLocal(f), hora: horaLocal(f) })),
  );
  if (!habito) return false;
  const ultimo = candidato.pedidos.reduce((a, b) => (a > b ? a : b));
  const hoy = diaLocal(ahora);
  return (
    tocaRecompraHabitual(habito, hoy, diasEntre(diaLocal(ultimo), hoy)) &&
    horaLocal(ahora) >= horaDeOferta(habito)
  );
}

/** Una por cliente y día. La de WhatsApp usa `habitual:`: si ya salió esa, no se repite aquí. */
export function claveHabitualMessenger(clienteId: string, hoy: string): string {
  return `habitual-ms:${clienteId}:${hoy}`;
}

export function claveHabitualWhatsapp(clienteId: string, hoy: string): string {
  return `habitual:${clienteId}:${hoy}`;
}

export function textoLoMismoDeSiempre(items: ItemCarritoResuelto[]): string {
  const subtotal = items.reduce((s, i) => s + i.precio * i.cantidad, 0);
  return `¡Hola! 👋 ¿Te mando lo mismo de siempre? 🍕\n${listaItems(items)}\n*${pesos(subtotal)}*`;
}
