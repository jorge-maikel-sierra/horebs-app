import { normalizarConsulta } from './intenciones-whatsapp';
import { pesos } from './resumen-pedido';

// "Vuelto para billete de 50", "Billete de 100", "Cambio para 40" (18 y 19 dic
// 2026): cinco chats pasaron a una persona solo por decir con cuánto pagan.
const HABLA_DE_CAMBIO = /\b(vuelto|billete|cambio|devuelta)\b/;
// "Cambio la dirección" no es el cambio de la plata.
const CAMBIA_ALGO =
  /\bcambi(o|ar|e|amos)\b.*\b(direccion|pedido|pizza|hora|metodo|pago|nombre|telefono)\b/;
const NUMERO = /\d[\d.,]*/g;
const SUFIJO_MIL = /^ ?(mil|k)\b/;
const MIL = 1000;
const MIN_BILLETE = 5000;
const MAX_BILLETE = 500000;

/** Con cuánto paga el cliente; `billete: null` si habla de cambio sin decir el monto. */
export function leerCambioEfectivo(
  texto: string,
): { billete: number | null } | null {
  const t = normalizarConsulta(texto);
  if (!HABLA_DE_CAMBIO.test(t) || CAMBIA_ALGO.test(t)) return null;
  const montos = [...t.matchAll(NUMERO)]
    .map((m) => {
      const n = Number(m[0].replace(/[.,]/g, ''));
      const resto = t.slice((m.index ?? 0) + m[0].length);
      return SUFIJO_MIL.test(resto) || n < MIL ? n * MIL : n;
    })
    .filter((n) => n >= MIN_BILLETE && n <= MAX_BILLETE);
  if (montos.length > 0) return { billete: Math.max(...montos) };
  return /\b(vuelto|billete)\b/.test(t) ? { billete: null } : null;
}

export const TEXTO_PIDE_BILLETE =
  '¿Con qué billete vas a pagar? Escríbeme el valor (por ejemplo 50 mil) y el domiciliario te lleva el cambio 💵';

export function textoCambioAnotado(billete: number, total: number): string {
  return `Anotado ✅ Pagas con ${pesos(billete)}: el domiciliario te lleva ${pesos(billete - total)} de cambio 💵`;
}

export function textoBilleteNoAlcanza(total: number): string {
  return `Tu pedido es de ${pesos(total)}: con ese billete no alcanza. ¿Con cuánto vas a pagar? 💵`;
}

export function notaDeCambio(billete: number, total: number): string {
  return `Paga en efectivo con ${pesos(billete)}: llevar ${pesos(billete - total)} de cambio.`;
}
