import type { ItemCarritoResuelto } from '../catalog/catalog.service';
import { MAX_DIRECCION } from '../pedidos/validar-pedido';
import type {
  CanalMensajeria,
  CheckoutWhatsapp,
  ModalidadPedido,
  PasoCheckout,
} from './conversaciones.tipos';
import { pesos, type LineaPedido } from './resumen-pedido';
import { esDireccionReal, esNombreReal } from './datos-pedido-bot';
import { intencionWhatsapp, normalizarConsulta } from './intenciones-whatsapp';
import { quitaUnAdicional } from './quitar-adicionales';
import { detectarIntencion } from './respuestas-fijas';
import { dosDigitos } from '../common/horario';
import { normalizarTelefonoCO } from '../pedidos/normalizar-telefono';
import { esTelefonoWhatsapp } from './id-whatsapp';

// Horario del bot: 11:00 a.m. a 11:00 p.m. (ver common/horario.ts).
export const MENSAJE_CERRADO =
  'Estamos cerrados 😴 Tomamos pedidos de 11:00 a.m. a 11:00 p.m. (el local abre a las 4:00 p.m.). Escríbenos desde las 11 y te lo dejamos reservado 🍕';

export interface ContextoCheckout {
  /** wa_id del cliente — en WhatsApp es también su teléfono. */
  identificadorExterno: string;
  conversacionId: string;
  /** wamid del mensaje que disparó el paso — idempotencia del pedido. */
  mensajeId: string | null;
  canal?: CanalMensajeria;
  telefono?: string | null;
}

/** El contexto de un paso que no nace de un mensaje del cliente (ej. el cálculo del modelo). */
export function contextoSinMensaje(datos: {
  identificadorExterno: string;
  conversacionId: string;
  canal?: CanalMensajeria;
  telefono?: string | null;
}): ContextoCheckout {
  return {
    identificadorExterno: datos.identificadorExterno,
    conversacionId: datos.conversacionId,
    mensajeId: null,
    canal: datos.canal,
    telefono: datos.telefono,
  };
}

const HORAS_MEDIO_DIA = 12;
const LARGO_MAX_SALUDO = 40;

export type MetodoPagoBot = 'efectivo' | 'transferencia' | 'tarjeta';

/** Lo que mandó el cliente, ya parseado del webhook. */
export type EntradaCheckout =
  | { tipo: 'boton'; id: string }
  | {
      tipo: 'ubicacion';
      latitud: number;
      longitud: number;
      direccion?: string;
      nombre?: string;
    }
  | { tipo: 'texto'; texto: string };

// Ids de botón: el prefijo `ck:` marca que lo maneja el checkout y no Gemini.
export const BOTON = {
  domicilio: 'ck:mod:domicilio',
  retiro: 'ck:mod:retiro',
  local: 'ck:mod:local',
  direccionAnterior: 'ck:dir:anterior',
  otraDireccion: 'ck:dir:otra',
  efectivo: 'ck:pago:efectivo',
  transferencia: 'ck:pago:transferencia',
  tarjeta: 'ck:pago:tarjeta',
  loMismo: 'ck:lomismo:si',
  verMenu: 'ck:lomismo:menu',
  otraCosa: 'ck:lomismo:otro',
  adicionalesSi: 'ck:ad:si',
  adicionalesNo: 'ck:ad:no',
  /** Venta adicional: la bebida sugerida para el carrito (venta-adicional.ts). */
  bebidaSi: 'ck:beb:si',
  bebidaNo: 'ck:beb:no',
  /** "No recibir más mensajes" de las plantillas de WhatsApp. */
  noRecibir: 'ck:promo:baja',
  /** El único botón del recordatorio de carrito: sigue con la pregunta del paso en curso. */
  retomar: 'ck:retomar',
} as const;

/** Filas de las listas de adicionales: ck:ad:p:<producto> y ck:ad:z:<variante de la pizza>. */
export const PREFIJO_ADICIONAL_PRODUCTO = 'ck:ad:p:';
export const PREFIJO_ADICIONAL_PIZZA = 'ck:ad:z:';

/** Prefijo de las filas de la lista de franjas: ck:hora:ya / ck:hora:18:30. */
export const PREFIJO_HORA = 'ck:hora:';

/** `ck:combo:<varianteId>` arranca el pedido del combo con esa bebida. */
export const PREFIJO_COMBO = 'ck:combo:';

/** `ck:pedir:<varianteId>`: el "Pedir ahora" de la respuesta a un precio. */
export const PREFIJO_PEDIR = 'ck:pedir:';

/** La variante que arranca el pedido de un toque (combo o "Pedir ahora"); null si no es uno de esos. */
export function varianteDeBoton(id: string): string | null {
  const prefijo = [PREFIJO_COMBO, PREFIJO_PEDIR].find((p) => id.startsWith(p));
  return prefijo ? id.slice(prefijo.length) || null : null;
}

/** `ck:mitad:<variante cobrada>:<otra mitad>` arma el carrito de una mitad y mitad ya cotizada; `ck:mitad:otro` pide otros sabores. */
export const PREFIJO_MITAD = 'ck:mitad:';
export const BOTON_MITAD_OTRO = `${PREFIJO_MITAD}otro`;

export function botonMitad(
  varianteId: string,
  varianteMitadId: string,
): string {
  return `${PREFIJO_MITAD}${varianteId}:${varianteMitadId}`;
}

export function mitadDeBoton(
  id: string,
): { varianteId: string; varianteMitadId: string } | null {
  if (!id.startsWith(PREFIJO_MITAD)) return null;
  const [varianteId, varianteMitadId] = id
    .slice(PREFIJO_MITAD.length)
    .split(':');
  return varianteId && varianteMitadId ? { varianteId, varianteMitadId } : null;
}

export const BOTONES_MODALIDAD = [
  { id: BOTON.domicilio, titulo: '🛵 Domicilio' },
  { id: BOTON.retiro, titulo: '🏃 Retiro' },
  { id: BOTON.local, titulo: '🍽️ En el local' },
];

export const BOTONES_PAGO = [
  { id: BOTON.efectivo, titulo: '💵 Efectivo' },
  { id: BOTON.transferencia, titulo: '🏦 Transferencia' },
  { id: BOTON.tarjeta, titulo: '💳 Tarjeta' },
];

function normalizar(texto: string): string {
  return texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
}

export function esRetomar(entrada: EntradaCheckout): boolean {
  return entrada.tipo === 'boton' && entrada.id === BOTON.retomar;
}

export function esBotonCheckout(id: string): boolean {
  return id.startsWith('ck:');
}

const MENCIONA_TRANSFERENCIA =
  /\b(trans?ferencia|transferir\w*|nequi|daviplata|brebe)\b|\bbre ?b\b/;
// Ya pagó, o pregunta por el titular: eso no es pedir cambiar el método.
const YA_TRANSFIRIO =
  /\b(ya (te )?(transferi|hice|pague|envie|mande)\w*|comprobante|a nombre|titular|de quien)\b/;

/**
 * Con un pedido ya creado, "¿lo puedo pagar por transferencia?" o
 * "Transferencia" (13 y 14 dic 2026: tarjeta que no pasó, efectivo que se
 * cambió) pide pasar el pedido a transferencia.
 */
export function quierePagarPorTransferencia(texto: string): boolean {
  const t = normalizar(texto);
  return MENCIONA_TRANSFERENCIA.test(t) && !YA_TRANSFIRIO.test(t);
}

// "Voy a pagar en efectivo", "Ok efectivo", "pago en efectivo".
const QUIERE_EFECTIVO = /\b(efectivo|en cash|cash)\b/;
const NO_ES_CAMBIO_A_EFECTIVO =
  /\b(billete|vueltos?|cambio de|sin efectivo|no (tengo|hay) efectivo)\b|\?/;

/** Con un pedido ya creado por transferencia, pide pagar en efectivo. */
export function quierePagarEnEfectivo(texto: string): boolean {
  const t = normalizar(texto);
  return QUIERE_EFECTIVO.test(t) && !NO_ES_CAMBIO_A_EFECTIVO.test(t);
}

// "Cancelar la adición" (19 dic 2026) quita un adicional, no el pedido.
export const esCancelar = (texto: string): boolean =>
  /^cancel(ar|a|o)?\b/.test(normalizar(texto)) && !quitaUnAdicional(texto);

/** Modalidad por botón o escrita ("a domicilio", "paso a recoger", "en el local"). */
export function modalidadDe(entrada: EntradaCheckout): ModalidadPedido | null {
  if (entrada.tipo === 'boton') {
    if (entrada.id === BOTON.domicilio) return 'domicilio';
    if (entrada.id === BOTON.retiro) return 'retiro';
    if (entrada.id === BOTON.local) return 'local';
    return null;
  }
  if (entrada.tipo !== 'texto') return null;
  const t = normalizar(entrada.texto);
  // Sin "envíame"/"mandame": en este paso también pueden pedir el menú.
  if (
    /\b(domicilio|envio|envi(an|en|ar|arla|arlo|amela|amelo)|llev(an|en|ar|enla|enlo|amela|amelo)|a (la|mi) casa)\b/.test(
      t,
    )
  )
    return 'domicilio';
  if (/\b(retir\w*|recog\w*|paso por|lo busco|para llevar)\b/.test(t))
    return 'retiro';
  if (/\b(local|comer (alla|ahi|aqui)|en la mesa)\b/.test(t)) return 'local';
  return null;
}

/** Método de pago por botón o escrito. */
export function metodoPagoDe(entrada: EntradaCheckout): MetodoPagoBot | null {
  if (entrada.tipo === 'boton') {
    if (entrada.id === BOTON.efectivo) return 'efectivo';
    if (entrada.id === BOTON.transferencia) return 'transferencia';
    if (entrada.id === BOTON.tarjeta) return 'tarjeta';
    return null;
  }
  if (entrada.tipo !== 'texto') return null;
  const t = normalizar(entrada.texto);
  if (/\b(efectivo|cash|billete)\b/.test(t)) return 'efectivo';
  if (/\b(transfer\w*|nequi|nu|bancolombia|daviplata)\b/.test(t))
    return 'transferencia';
  if (/\b(tarjeta|datafono|debito|credito)\b/.test(t)) return 'tarjeta';
  return null;
}

// "Si ya está lista me la puede enviar para pagar al entregar" (13 dic 2026,
// Messenger) pasó a una persona en vez de tomar "lo antes posible".
const FRASE_LO_ANTES_POSIBLE =
  /\b(lo antes posible|lo mas pronto|lo mas rapido|cuanto antes|ya mismo|de una|ahorita|de inmediato|enseguida|en seguida|al instante|si ya (esta|este) lista|cuando (este|esta|salga|puedan|pueda)|apenas (este|esta|salga))\b/;
// "Ya" y "Para ya" a secas cayeron al modelo, que pasó el pedido a una
// persona en vez de seguir al pago (21 nov 2026, dos pedidos).
const RESPUESTA_CORTA_YA =
  /^(para |pa |pal )?(ya|ahora|ahora mismo|inmediato|inmediatamente|rapido|pronto)( (por favor|porfa|gracias))?[\s.!]*$/;

/** Franja elegida en la lista ('ya' o 'HH:MM'), o "lo antes posible" escrito. */
export function horaDe(entrada: EntradaCheckout): string | null {
  if (entrada.tipo === 'boton') {
    return entrada.id.startsWith(PREFIJO_HORA)
      ? entrada.id.slice(PREFIJO_HORA.length)
      : null;
  }
  if (entrada.tipo !== 'texto') return null;
  const t = normalizar(entrada.texto);
  return FRASE_LO_ANTES_POSIBLE.test(t) || RESPUESTA_CORTA_YA.test(t)
    ? 'ya'
    : null;
}

const MINUTOS_EN_HORA = 60;
const MEDIODIA = 12;
const ULTIMA_HORA = 23;
const DIGITOS_HORA = 2;
const HORA_ESCRITA =
  /^(?:(?:para|pa|pal|a) )?(?:las? )?(\d{1,2})(?:[:.;,h](\d{2}))? ?(am|pm)?(?: en punto)?[\s.!]*$/;

/**
 * La hora que el cliente escribió en vez de tocar la lista ("6pm", "para la 6",
 * "7:30 p.m."): 'HH:MM' en 24 h, con la tarde por defecto. null si no es una hora.
 * El 13 dic 2026 "Para la 6" y "6pm" recibieron tres veces la misma lista.
 */
export function horaEscrita(texto: string): string | null {
  const t = normalizar(texto)
    .replace(/\b([ap])\.? ?m\.?/g, '$1m')
    .replace(/\bde la (tarde|noche)\b/g, 'pm');
  const m = HORA_ESCRITA.exec(t);
  if (!m) return null;
  const hora = Number(m[1]);
  const minutos = Number(m[2] ?? '0');
  if (hora > ULTIMA_HORA || minutos >= MINUTOS_EN_HORA) return null;
  const h24 = m[3] === 'am' || hora >= MEDIODIA ? hora : hora + MEDIODIA;
  if (h24 > ULTIMA_HORA || (m[3] === 'am' && hora < 1)) return null;
  const dos = (n: number): string => String(n).padStart(DIGITOS_HORA, '0');
  return `${dos(h24)}:${dos(minutos)}`;
}

/** "📍 Calle 1 # 2-3 — https://maps.google.com/?q=11.5,-72.9" */
export function direccionDeUbicacion(
  entrada: Extract<EntradaCheckout, { tipo: 'ubicacion' }>,
): string {
  const mapa = `https://maps.google.com/?q=${entrada.latitud},${entrada.longitud}`;
  const texto = [entrada.nombre, entrada.direccion]
    .filter((t) => t?.trim())
    .join(', ');
  return texto ? `${texto} — ${mapa}` : `📍 ${mapa}`;
}

const MIN_DIRECCION = 5;

// Una dirección trae un número o una palabra de dirección: "No sólo quiero
// una" se guardó como dirección en producción (18 nov) porque solo se medía
// el largo.
const SENAL_DE_DIRECCION =
  /\d|#|\b(calle|cl|cll|carrera|cra|kra|kr|cr|mz|manzana|barrio|casa|apto|apartamento|diagonal|dg|transversal|tv|avenida|av|frente|urbanizacion|conjunto|sector|edificio|lote|vereda)\b/i;

// "Por el batallón", "Me encuentro en éxito", "Viva guajira" (15–17 dic 2026):
// en Riohacha se da el sitio conocido, y el bot los rechazó tres veces hasta
// que el cliente se fue. Es una referencia real; el equipo confirma el punto.
const SENAL_DE_REFERENCIA =
  /\b(por (el|la|los|las)|cerca (de|del)|al lado|junto a|detras|enfrente|batallon|exito|viva|sena|estadio|hospital|clinica|colegio|universidad|hotel|plaza|parque|terminal|aeropuerto|iglesia|tienda|restaurante|supermercado|centro comercial|malecon|muelle)\b/i;

/** Misma cota que el checkout web (`MAX_DIRECCION`); menos de 5 no es una dirección. */
export function direccionEscritaValida(texto: string): boolean {
  const limpio = texto.trim();
  const sinTildes = limpio.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return (
    limpio.length >= MIN_DIRECCION &&
    limpio.length <= MAX_DIRECCION &&
    (SENAL_DE_DIRECCION.test(sinTildes) || SENAL_DE_REFERENCIA.test(sinTildes))
  );
}

/**
 * "Soy Jorge Sierra" → { nombre: 'Jorge', apellido: 'Sierra' }. Con una
 * sola palabra el apellido queda null y el bot lo pide aparte.
 */
export function separarNombre(texto: string): {
  nombre: string | null;
  apellido: string | null;
} {
  const limpio = texto
    .trim()
    .replace(/^(soy|me llamo|mi nombre es|a nombre de|es)\s+/i, '')
    .replace(/[^\p{L}\s'-]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const palabras = limpio.split(' ').filter(Boolean);
  if (palabras.length === 0) return { nombre: null, apellido: null };
  const capital = (p: string): string =>
    p.charAt(0).toUpperCase() + p.slice(1).toLowerCase();
  return {
    nombre: capital(palabras[0]),
    apellido:
      palabras.length > 1 ? palabras.slice(1).map(capital).join(' ') : null,
  };
}

const MAX_PALABRAS_NOMBRE = 5;
// El 1 dic 2026 un cliente escribió "3043223831 este es el número para que me
// llame el domicilio nairobis zarraga" y todo quedó como su apellido.
const PALABRAS_DE_FRASE =
  /\b(numero|llame|llamen|llamar|domicilio|quiero|pedido|este|esta|porfa|favor|gracias|telefono|celular|whatsapp|direccion|barrio|calle|carrera|pizzas?|combo|menu|retiro|local)\b/;

/** Un nombre y apellido escritos como tal, no una frase con el dato en medio. */
export function esNombrePlausible(texto: string): boolean {
  const sinNumeros = normalizar(texto).replace(/\d+/g, ' ').trim();
  const palabras = sinNumeros.split(/\s+/).filter(Boolean);
  return (
    palabras.length > 0 &&
    palabras.length <= MAX_PALABRAS_NOMBRE &&
    !PALABRAS_DE_FRASE.test(sinNumeros)
  );
}

export function aplicarNombreYApellido(
  checkout: CheckoutWhatsapp,
  texto: string,
): boolean {
  const { nombre, apellido } = separarNombre(texto);
  if (!nombre) return false;
  if (checkout.nombre && !checkout.apellido) {
    checkout.apellido = [nombre, apellido].filter(Boolean).join(' ');
  } else {
    checkout.nombre = nombre;
    checkout.apellido = apellido ?? undefined;
  }
  return true;
}

const ACEPTA_DIRECCION =
  /^(si|sii|sip|ok|dale|claro|correcto|esa|ahi|alli|la misma|si ahi|si señor|si senor)[\s.!,]*(ahi|alli|esa|por favor|porfa|gracias)?[\s.!]*$/;

export function completarDireccion(
  checkout: CheckoutWhatsapp,
  entrada: EntradaCheckout,
): boolean {
  // "Si" escrito en vez de tocar "Sí, ahí" (6 dic 2026) recibía "Necesito
  // la dirección completa" sobre la misma dirección que el bot ofreció.
  const aceptaSugerida =
    (entrada.tipo === 'boton' && entrada.id === BOTON.direccionAnterior) ||
    (entrada.tipo === 'texto' &&
      ACEPTA_DIRECCION.test(normalizar(entrada.texto)));
  if (aceptaSugerida && checkout.direccionSugerida) {
    checkout.direccion = checkout.direccionSugerida;
    return true;
  }
  if (entrada.tipo === 'texto' && direccionEscritaValida(entrada.texto)) {
    checkout.direccion = entrada.texto.trim();
    return true;
  }
  return false;
}

const LARGO_TELEFONO_CO = 10;

export function validarTelefonoCO(texto: string): string | null {
  const digitos = normalizarTelefonoCO(texto);
  return digitos.length === LARGO_TELEFONO_CO ? digitos : null;
}

/**
 * `telefonoContexto` es el de `telefonoDelContexto`: en WhatsApp solo falta
 * cuando el cliente escribe con nombre de usuario y Meta no manda su número.
 */
export function faltaTelefono(
  checkout: CheckoutWhatsapp,
  telefonoContexto?: string | null,
): boolean {
  return !telefonoContexto && !checkout.telefono;
}

/** Nombre y apellido que escribió el cliente; un relleno del modelo no cuenta. */
export function tieneNombreReal(datos: {
  nombre?: string | null;
  apellido?: string | null;
}): boolean {
  // Un cliente guardado antes del filtro de frases ("Este Es El Número Para
  // Que Me Llame…", 1 dic 2026) se vuelve a preguntar, no se reutiliza.
  return (
    esNombreReal(datos.nombre ?? '') &&
    esNombreReal(datos.apellido ?? '') &&
    esNombrePlausible(`${datos.nombre} ${datos.apellido}`)
  );
}

/**
 * El teléfono del cliente: en WhatsApp casi siempre es su id; con nombre de
 * usuario el id es un BSUID y vale el que dio, igual que en Messenger.
 */
export function telefonoDelContexto(ctx: ContextoCheckout): string | undefined {
  if (ctx.telefono) return ctx.telefono;
  return (!ctx.canal || ctx.canal === 'whatsapp') &&
    esTelefonoWhatsapp(ctx.identificadorExterno)
    ? ctx.identificadorExterno
    : undefined;
}

/** Qué falta para poder cobrar, en orden. */
export function siguientePaso(
  checkout: CheckoutWhatsapp,
  telefonoContexto?: string | null,
): PasoCheckout {
  if (!checkout.modalidad) return 'modalidad';
  if (
    checkout.modalidad === 'domicilio' &&
    !esDireccionReal(checkout.direccion)
  )
    return 'direccion';
  if (!tieneNombreReal(checkout)) return 'nombre';
  if (faltaTelefono(checkout, telefonoContexto)) return 'telefono';
  if (!checkout.entrega) return 'hora';
  return 'pago';
}

/**
 * Saludo o intención de pedir, corto: ahí tiene sentido ofrecer "lo mismo
 * de la última vez". Una pregunta concreta ("¿a qué hora abren?") va a
 * Gemini.
 */
export function esSaludoOIntencionDePedir(texto: string): boolean {
  const t = normalizar(texto);
  return (
    t.length <= LARGO_MAX_SALUDO &&
    /^(hola|buenas|buenos|buen dia|hey|ola|que mas|menu|quiero pedir|quiero|pedir|un pedido|hacer un pedido)\b/.test(
      t,
    )
  );
}

export function lineasDeCarrito(items: ItemCarritoResuelto[]): LineaPedido[] {
  return items.map((i) => ({
    cantidad: i.cantidad,
    productoNombre: i.productoNombre,
    varianteNombre: i.conTamanos ? i.varianteNombre : null,
    precioUnitario: i.precio,
  }));
}

/** 'ya' → "lo antes posible"; 'HH:MM' → "6:30 p.m. (reserva)". */
export function textoEntrega(entrega: string | undefined): string | undefined {
  if (!entrega) return undefined;
  if (entrega === 'ya') return 'lo antes posible';
  const [h, m] = entrega.split(':').map(Number);
  const h12 = h % HORAS_MEDIO_DIA === 0 ? HORAS_MEDIO_DIA : h % HORAS_MEDIO_DIA;
  return `${h12}:${dosDigitos(m)} ${h < HORAS_MEDIO_DIA ? 'a.m.' : 'p.m.'} (reserva)`;
}

export function listaItems(items: ItemCarritoResuelto[]): string {
  return items
    .map(
      (i) =>
        `• ${i.cantidad}x ${i.productoNombre}${i.conTamanos ? ` (${i.varianteNombre})` : ''}`,
    )
    .join('\n');
}

export const BOTONES_LO_MISMO = [
  { id: BOTON.loMismo, titulo: 'Sí, lo mismo' },
  { id: BOTON.verMenu, titulo: 'Ver el menú' },
  { id: BOTON.otraCosa, titulo: 'Otra cosa' },
];

/** "¿Te mando lo mismo de la última vez?" con la lista y el subtotal. */
export function textoLoMismo(
  nombre: string | null | undefined,
  items: ItemCarritoResuelto[],
): string {
  const subtotal = items.reduce((s, i) => s + i.precio * i.cantidad, 0);
  return `¡Hola${nombre ? ` ${nombre}` : ''}! 👋 ¿Te mando lo mismo de la última vez?\n${listaItems(items)}\n*${pesos(subtotal)}*`;
}

export const TEXTO_DIRECCION_INCOMPLETA =
  'Necesito saber a dónde llevarlo 🛵 Escríbeme calle o carrera y barrio, o un sitio conocido cerca (ej. "frente al Éxito"). Si quieres cambiar el pedido, escribe "cancelar".';

// "Puedes enviar foto", "Q trae la pizza ingredientes" (8 dic 2026): sin "?",
// y el paso de la dirección le contestó tres veces "Necesito la dirección
// completa" hasta que el cliente canceló.
const INICIO_PREGUNTA =
  /^(y )?(q|que|cual|cuales|cuanto|cuantos|cuantas|como|donde|cuando|puedes|puede|pueden|podrias|tienen|tiene|hay|me (envias|mandas|regalas|pasas))\b/;

/** Una pregunta ("¿cuánto es el domicilio?") la contesta el resto del bot, no el paso en curso. */
export function esPregunta(texto: string): boolean {
  return (
    texto.includes('?') ||
    INICIO_PREGUNTA.test(normalizarConsulta(texto)) ||
    detectarIntencion(texto) !== null ||
    intencionWhatsapp(texto) !== null
  );
}

export const TEXTO_PEDIDO_VIEJO =
  'Ese pedido ya no está en curso. Si quieres armar uno nuevo, pídeme el menú 🍕';
export const TEXTO_PEDIDO_CANCELADO =
  'Listo, cancelé el pedido en curso. Si quieres arrancar de nuevo, pídeme el menú 🍕';
export const TEXTO_NOMBRE_NO_ENTENDIDO =
  'No alcancé a leer tu nombre 🙂 Escríbeme solo tu nombre y apellido, por ejemplo: Ana Pérez.';
export const TEXTO_PEDIR_NOMBRE =
  '¿A nombre de quién va el pedido? Escríbeme nombre y apellido 🙂';
