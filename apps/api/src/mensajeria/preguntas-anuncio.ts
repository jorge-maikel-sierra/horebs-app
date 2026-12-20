import { textoAdicionales } from './adicionales';
import { normalizarConsulta } from './intenciones-whatsapp';
import type { ProductoDto } from '../catalog/catalog.service';
import { COBERTURA_DOMICILIO } from '../common/contacto';
import { COSTO_DOMICILIO_DEFAULT } from '../common/costos';
import { DIRECCION_CON_ZONA, HORARIO } from './gemini-prompt';
import { pesos } from './resumen-pedido';

/**
 * Preguntas sugeridas de los anuncios de Meta que el modelo contestaba mal
 * (dic 2026): "¿Se puede personalizar la pizza con ingredientes adicionales?"
 * recibía un rango de precios inventado y "Quiero hacer una reserva." una
 * reserva de mesa con fecha y número de personas. Se contestan con texto fijo
 * y siempre terminan en un botón para pedir.
 */
export type PreguntaAnuncio = 'personalizar' | 'reserva' | 'negocio' | 'novena';

// Un mensaje largo trae más cosas que la pregunta del anuncio: lo atiende el flujo normal.
const MAX_LARGO = 100;

const PERSONALIZAR =
  /\b(personaliz\w*|ingredientes? (adicional\w*|extras?)|agregar\w* ingredientes?|adicionales?)\b/;
// El combo no admite cambios: esa pregunta tiene su propia respuesta.
const COMBO = /\b(combos?)\b/;
const RESERVA = /\b(reserva\w*|reservacion\w*|apartar (una )?mesa)\b/;
// "¿Pueden contarme algo más sobre el anuncio?" y "¿Podrían darme más
// información del negocio?" (6 dic 2026): el modelo preguntó "¿de qué
// anuncio me hablas?" y dio bienvenidas largas sin botón para pedir.
// Botón del anuncio "Quiero una pizza para la novena" (15 dic 2026).
const NOVENA = /\bnovenas?\b/;
const NEGOCIO =
  /\b(sobre|del) (el )?anuncio\b|\bmas (informacion|info) (del|sobre el) (negocio|restaurante|local)\b/;

// "¿Hay alguien con quien pueda chatear?" es el botón del anuncio (19 dic 2026): el bot saluda y ayuda a pedir.
const BOTON_CHATEAR =
  /^(hola )?(hay )?alguien con (quien|el que) (pueda |puedo )?(chatear|hablar|escribir)[\s?.!]*$/;

export function esBotonDelAnuncioChatear(texto: string): boolean {
  return BOTON_CHATEAR.test(normalizarConsulta(texto));
}

export function preguntaDeAnuncio(texto: string): PreguntaAnuncio | null {
  const t = normalizarConsulta(texto);
  if (t.length > MAX_LARGO) return null;
  if (RESERVA.test(t)) return 'reserva';
  if (NEGOCIO.test(t)) return 'negocio';
  if (NOVENA.test(t) && !COMBO.test(t)) return 'novena';
  if (PERSONALIZAR.test(t) && !COMBO.test(t)) return 'personalizar';
  return null;
}

/** Sí se personaliza, con los adicionales y precios de la base. null si no hay adicionales cargados. */
export function textoPersonalizar(productos: ProductoDto[]): string | null {
  const adicionales = textoAdicionales(productos);
  return adicionales
    ? `¡Sí! Le puedes agregar lo que quieras 🙌\n${adicionales}`
    : null;
}

/** Horario del bot: pedidos desde las 11:00 a. m. y entregas desde las 4:00 p. m. cada 30 minutos. */
export const TEXTO_RESERVA =
  'Puedes dejar tu pedido reservado 🍕 Te lo tomamos desde las 11:00 a. m. y te lo entregamos desde las 4:00 p. m., en la franja de 30 minutos que elijas.\nArma tu pedido aquí mismo y al final eliges la hora 👇';

/** Quiénes somos en tres líneas, con el combo si hoy se vende. */
export function textoNegocio(combo: string | null): string {
  return [
    `Somos Pizzería Horebs 🍕 Estamos en la ${DIRECCION_CON_ZONA} y atendemos ${HORARIO.charAt(0).toLowerCase()}${HORARIO.slice(1)}.`,
    `Llevamos a domicilio a ${COBERTURA_DOMICILIO} por ${pesos(COSTO_DOMICILIO_DEFAULT)}.`,
    combo,
  ]
    .filter(Boolean)
    .join('\n\n');
}
