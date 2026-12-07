import { TIEMPO_ENTREGA_APROX } from '../common/contacto';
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

export const BOTONES_SALUDO: BotonRespuesta[] = [
  { id: BOTON.verMenu, titulo: 'Ver el menú' },
  { id: BOTON_VER_COMBO, titulo: 'Ver el combo' },
];

export function textoTiempoEntrega(): string {
  return `El tiempo aproximado de entrega es de ${TIEMPO_ENTREGA_APROX} 🛵`;
}

export const BOTONES_ADICIONALES: BotonRespuesta[] = [
  { id: BOTON.adicionalesSi, titulo: 'Sí, agregar' },
  { id: BOTON.adicionalesNo, titulo: 'No, seguir' },
];

export const TEXTO_RETOMA_ADICIONALES =
  'Seguimos con tu pedido 🍕 ¿Le agregamos algún adicional (borde de queso, jamón, pepperoni…) o seguimos?';

// Segundo saludo seguido: no se repite la bienvenida entera (6 dic 2026).
export const TEXTO_SALUDO_CORTO = '¡Aquí estoy! 🍕 ¿Qué se te antoja hoy?';

// El combo pausado desde el panel cuando la cocina no da abasto.
export const TEXTO_COMBO_PAUSADO =
  'Hoy el Combo Personal no está disponible 😕 Te dejo la pizza de la casa para que pidas de una 👇';
