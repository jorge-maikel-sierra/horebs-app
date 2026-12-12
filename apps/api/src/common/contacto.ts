/** Chat de WhatsApp del bot (320 567 4313): donde el cliente sigue su pedido. */
export const ENLACE_WHATSAPP_BOT = 'https://wa.me/573205674313';

/**
 * WhatsApp del negocio (315 786 1208). Se le manda a un cliente de Messenger
 * o Instagram solo cuando pide el número de WhatsApp (decisión del dueño,
 * 13 nov 2026): al tocarlo se le abre el chat.
 */
export const ENLACE_WHATSAPP_NEGOCIO = 'https://wa.me/573157861208';

/** Cobertura del domicilio: decisión del dueño, 20 nov 2026 (ver CLAUDE.md). */
export const COBERTURA_DOMICILIO = 'toda la zona urbana de Riohacha';

/** Decisión del dueño, 3 dic 2026: la diferencia la cotiza una persona, nunca el bot. */
export const AVISO_ZONA_LEJANA =
  'Si tu zona es muy lejana, el equipo te confirma la diferencia del domicilio.';

/** Tiempo aproximado de entrega confirmado por el dueño (3 dic 2026). */
export const TIEMPO_ENTREGA_APROX = 'unos 30 minutos';

/** Abre directo el formulario de reseña de la ficha de Google (placeId de Pizzeria Horebs). */
export const ENLACE_RESENA_GOOGLE =
  'https://search.google.com/local/writereview?placeid=ChIJu6cS8Kdji44R_bd9ffP39PM';

/** El mismo WhatsApp del negocio, escrito para leerlo (respuestas públicas en Google). */
export const TELEFONO_NEGOCIO = '+57 315 786 1208';

/** Llave de Banco Nu (CLAUDE.md); es Bre-B, así que sirve desde Nequi o cualquier banco (dueño, 7 dic 2026). */
export const LLAVE_TRANSFERENCIA = '1118843420';
// Titular de la llave (dueño, 12 dic 2026): el bot lo dice cuando el cliente lo
// pregunta antes de transferir; el PDF del comprobante sigue sin nombre personal.
export const TITULAR_LLAVE = 'Jorge Maikel Sierra Amaya';
