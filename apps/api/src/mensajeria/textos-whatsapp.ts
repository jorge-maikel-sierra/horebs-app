import {
  LLAVE_TRANSFERENCIA,
  TIEMPO_ENTREGA_APROX,
  TITULAR_LLAVE,
} from '../common/contacto';
import { BOTON } from './checkout-whatsapp';
import type { BotonRespuesta } from './mensajes-interactivos';

export const TEXTO_SIN_DESCUENTO_VOLUMEN =
  'Por WhatsApp no manejamos descuentos por cantidad ni por pedidos grandes. Si quieres una cotización para un pedido grande, escribe *humano* y te atiende el equipo 🙌';

export const MENSAJE_ARCHIVO_RECIBIDO =
  '¡Recibí tu archivo! 📎 Ya le avisé al equipo para que lo revise y te responda por acá.';

export const TEXTO_COMBO_SIN_CAMBIOS =
  'El combo no admite cambios ni adicionales 🙏 Si quieres armar una pizza a tu gusto, pídeme el menú.';

export const AVISO_COMBO_SIN_ADICIONALES =
  '(El Combo Personal no admite adicionales.)';

export const MENSAJE_AUDIO_AL_EQUIPO =
  'No pude escuchar bien tu audio 🙏 Ya le avisé al equipo para que lo escuche y te responda por acá.';

export const TEXTO_PAGO_ANOTADO =
  'Anotado ✅ El método de pago lo confirmas al final tocando el botón.';

// Sin el prefijo `ck:`: no es un paso del checkout, solo muestra el combo.
export const BOTON_VER_COMBO = 'wa:combo';

// Dic 2026: quien llega del anuncio pide pizza grande, no el combo (1 combo
// en 13 días). En temporada de novenas el saludo abre con la pizza para la novena.
export const BOTON_NOVENA = 'wa:novena';

export const BOTONES_SALUDO: BotonRespuesta[] = [
  { id: BOTON_NOVENA, titulo: 'Pizza para la novena' },
  { id: BOTON.verMenu, titulo: 'Ver el menú' },
  { id: BOTON_VER_COMBO, titulo: 'Ver el combo' },
];

/** Botones del saludo que se contestan con texto fijo (no son pasos del checkout). */
export const BOTONES_FIJOS_SALUDO = new Set([BOTON_VER_COMBO, BOTON_NOVENA]);

const INICIO_NOVENAS = '2026-12-01';
const FIN_NOVENAS = '2026-12-24';

/** Del 1 al 24 de diciembre (hora de Colombia) se ofrece la pizza para la novena. */
export function esTemporadaNovena(ahora: Date): boolean {
  const dia = ahora.toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
  return dia >= INICIO_NOVENAS && dia <= FIN_NOVENAS;
}

export const TEXTO_NOVENA =
  'Para la novena te recomendamos la de la casa 🍕 Toca *Pedir ahora*, elige el tamaño y te confirmamos el pedido por aquí. Si prefieres otro sabor, escribe *menú*.';

export function textoTiempoEntrega(): string {
  return `El tiempo aproximado de entrega es de ${TIEMPO_ENTREGA_APROX} 🛵`;
}

export const BOTONES_ADICIONALES: BotonRespuesta[] = [
  { id: BOTON.adicionalesSi, titulo: 'Sí, agregar' },
  { id: BOTON.adicionalesNo, titulo: 'No, seguir' },
];

export const BOTONES_SEGUIR_ADICIONALES = [
  { id: BOTON.adicionalesSi, titulo: 'Otro adicional' },
  { id: BOTON.adicionalesNo, titulo: 'Listo, seguir' },
];

export const TEXTO_RETOMA_ADICIONALES =
  'Seguimos con tu pedido 🍕 ¿Le agregamos algún adicional (borde de queso, jamón, pepperoni…) o seguimos?';

// Segundo saludo seguido: no se repite la bienvenida entera (6 dic 2026).
export const TEXTO_SALUDO_CORTO = '¡Aquí estoy! 🍕 ¿Qué se te antoja hoy?';

// El combo pausado desde el panel cuando la cocina no da abasto.
export const TEXTO_COMBO_PAUSADO =
  'Hoy el Combo Personal no está disponible 😕 Te dejo la pizza de la casa para que pidas de una 👇';

/** El pedido ya creado pasó a transferencia: la llave y qué sigue. */
export function textoPasoATransferencia(): string {
  return `Listo ✅ Tu pedido queda por transferencia: llave Bre-B *${LLAVE_TRANSFERENCIA}* (Banco Nu), a nombre de ${TITULAR_LLAVE}. Puedes pagar desde Nequi, Daviplata o cualquier banco. Mándame la foto del comprobante por aquí y el equipo lo confirma 🍕`;
}

/** Quien pide factura (a veces con NIT de empresa) debe saberlo desde la primera respuesta. */
export const TEXTO_SIN_FACTURA =
  'Entregamos un comprobante de venta con los datos de Pizzería Horebs y, si nos escribes el nombre y NIT de tu empresa, también los de ella 🧾 No es factura electrónica DIAN. Si con eso no te sirve, escribe "humano" y una persona te ayuda.';

export const TEXTO_PASO_A_EFECTIVO =
  'Listo ✅ Tu pedido queda en efectivo: pagas cuando te lo entreguen 🍕';
