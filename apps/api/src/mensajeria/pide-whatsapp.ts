/** Cuándo un mensaje (ya normalizado) pide el WhatsApp o el número del negocio. */
const PALABRA_WHATSAPP =
  /\b(whatsapp|whatsap|wasap|wsp|wpp|wp|watsap|whats|wh?ats? ?sa+p+|guasap+)\b/;
// "Teléfono", "el número?", "número de domicilio": piden el contacto aunque no digan "dame".
const SOLO_CONTACTO =
  /^(el |su |un )?(numero|telefono|celular|contacto)( de (contacto|domicilio|domicilios|whatsapp|pedidos))?\??$|\bnumero (de|para) (domicilio|domicilios|pedidos|pedir)\b/;
const PALABRA_NUMERO = /\b(numero|telefono|tel|celular|contacto)\b/;
const PIDE_EL_DATO =
  /\b(su|sus|tu|el|cual|cuales|tienen|dame|deme|regalame|regala|pasame|pasa|deseo|quiero|necesito|da|das|envia|enviame|manda|mandame)\b/;
// "mi número es…", "300 839 2278" o "el número de mi pedido": no piden el contacto del negocio.
const NO_ES_CONTACTO =
  /\bmi (numero|telefono|celular|whatsapp)\b|\d{7,}|\bnumero de (mi |su |tu |el )?(pedido|orden|cuenta|guia)\b/;

/** "¿Cuál es el número de WhatsApp?", "deseo su número de contacto": pide el contacto del negocio. */
export function pideWhatsapp(t: string): boolean {
  if (NO_ES_CONTACTO.test(t)) return false;
  return (
    PALABRA_WHATSAPP.test(t) ||
    SOLO_CONTACTO.test(t) ||
    (PALABRA_NUMERO.test(t) && PIDE_EL_DATO.test(t))
  );
}
