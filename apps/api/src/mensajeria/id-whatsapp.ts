/**
 * Con los nombres de usuario de WhatsApp (2026), Meta deja de mandar el
 * número (`from`) de quien no lo comparte y lo identifica con un BSUID
 * (`from_user_id`, ej. "CO.13491208655302741918"). El 4 y 5 dic 2026 esos
 * mensajes se perdían enteros: el bot ni los guardaba ni los contestaba.
 */
const SOLO_DIGITOS = /^\d+$/;

/** true si el id de WhatsApp es un número de teléfono y no un BSUID. */
export function esTelefonoWhatsapp(id: string): boolean {
  return SOLO_DIGITOS.test(id);
}

/** A un número se le escribe con `to`; a un BSUID, con `recipient`. */
export function destinatarioWhatsapp(id: string): Record<string, string> {
  return esTelefonoWhatsapp(id) ? { to: id } : { recipient: id };
}
