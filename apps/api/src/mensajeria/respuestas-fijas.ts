import { medidasPedidas } from './tamanos-pizza';
import { esBotonDelAnuncioChatear } from './preguntas-anuncio';
import {
  AVISO_ZONA_LEJANA,
  COBERTURA_DOMICILIO,
  ENLACE_WHATSAPP_NEGOCIO,
  LLAVE_TRANSFERENCIA,
  TELEFONO_NEGOCIO,
  TITULAR_LLAVE,
} from '../common/contacto';
import { COSTO_DOMICILIO_DEFAULT } from '../common/costos';
import { estadoAtencion } from '../common/horario';
import {
  PROMO_PORCENTAJE,
  diaSemanaBogota,
  promocionActiva,
} from '../common/promocion';
import {
  DIRECCION_CON_ZONA,
  ESTADO_ATENCION_TEXTO,
  HORARIO,
} from './gemini-prompt';
import { esPedidoGrande } from './pedido-grande';
import { pesos } from './resumen-pedido';

/**
 * Lo que más preguntan los clientes de Messenger e Instagram, contestado con
 * texto fijo: el dato sale de las constantes del negocio (CLAUDE.md) y no del
 * modelo, así que no hay precios ni reglas inventadas.
 */

export type IntencionFija =
  | 'saludo'
  | 'humano'
  | 'whatsapp'
  | 'descuento'
  | 'pedir'
  | 'menu'
  | 'domicilio'
  | 'precios'
  | 'horarioUbicacion'
  | 'horario'
  | 'ubicacion'
  | 'tamanos'
  | 'pagos'
  | 'mitad'
  | 'gracias'
  | 'linkPago'
  | 'envioGratis'
  | 'telefono'
  | 'barrio'
  | 'titularLlave'
  | 'empleo'
  | 'retiro';

const LUNES = 1;
const MARTES = 2;
const MIERCOLES = 3;
const JUEVES = 4;
const NOMBRES_DIA = [
  'domingo',
  'lunes',
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábado',
];
const MAX_LARGO_SALUDO = 30;
// Un mensaje largo trae los datos de un pedido (nombre, dirección, teléfono):
// no es una pregunta y lo atiende el flujo de pedido, no una respuesta fija.
const MAX_LARGO_PREGUNTA = 90;
const MAX_LARGO_PREGUNTA_MITAD = 140;
const MAX_LARGO_GRACIAS = 25;
// Un mensaje con dos preguntas ("precio de la grande… o tienen WhatsApp")
// se contesta con las dos respuestas fijas, nunca con más.
const MAX_INTENCIONES = 2;

function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\p{L}\p{N}%?!.,#\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function proximoDiaConDescuento(dia: number): string {
  if (dia === MIERCOLES) return 'mañana jueves';
  if (dia === MARTES) return 'mañana miércoles';
  if (dia === LUNES) return 'este miércoles';
  return 'el próximo miércoles';
}

/** Respuesta al "¿cómo aplico el 20% de descuento?": cambia con el día y la hora. */
export function textoDescuento(ahora: Date): string {
  const dia = diaSemanaBogota(ahora);
  const hoy = NOMBRES_DIA.at(dia) ?? '';
  const alcance = `Es sobre el valor de tus pizzas (el domicilio no tiene descuento) y se aplica solo, al armar tu pedido por aquí.`;
  if (promocionActiva(ahora)) {
    return `¡Sí! 🎉 Hoy ${hoy} tienes ${PROMO_PORCENTAJE}% de descuento, hasta las 8:00 p.m.\n${alcance}\n¿Quieres hacer tu pedido ahora?`;
  }
  const regla = `El descuento del ${PROMO_PORCENTAJE}% aplica solo los miércoles y jueves, hasta las 8:00 p.m.`;
  const sufijo =
    dia === JUEVES || dia === MIERCOLES
      ? 'Hoy ya terminó.'
      : `Hoy ${hoy} no está activo.`;
  return `${regla}\n${sufijo} Vuelve ${proximoDiaConDescuento(dia)} y aprovéchalo 🍕`;
}

function capitalizar(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export function textoHorarioFijo(ahora: Date): string {
  const estado = capitalizar(ESTADO_ATENCION_TEXTO[estadoAtencion(ahora)]);
  return `Nuestro horario: ${HORARIO} 🕓\n${estado}`;
}

export function textoUbicacion(): string {
  return `Estamos en la ${DIRECCION_CON_ZONA} 📍`;
}

export function textoDomicilio(): string {
  return `Llegamos a ${COBERTURA_DOMICILIO} por ${pesos(COSTO_DOMICILIO_DEFAULT)} 🛵\n${AVISO_ZONA_LEJANA}`;
}

export function textoGracias(): string {
  return '¡Con gusto! 🍕 Aquí estoy si se te antoja algo.';
}

export function textoLinkPago(): string {
  return 'Ese es tu link de pago seguro de Bold ✅ Ábrelo para pagar con tarjeta; apenas se acredite el pago te aviso por aquí 🍕';
}

export function textoWhatsapp(): string {
  return `Claro 👇 Toca este enlace y se te abre nuestro chat de WhatsApp:\n${ENLACE_WHATSAPP_NEGOCIO}\nSi prefieres, aquí mismo también te tomo el pedido 🍕`;
}

export function textoTamanos(consulta = ''): string {
  const medidas = medidasPedidas(consulta);
  const titulo =
    medidas.length === 1
      ? `Así es nuestra pizza ${medidas[0].nombre.toLowerCase()} 🍕`
      : 'Así son nuestras pizzas 🍕';
  const lineas = medidas.map(
    (m) =>
      `${m.nombre}: ${m.porciones} porciones, ${m.centimetros} centímetros de diámetro`,
  );
  return [titulo, ...lineas].join('\n');
}

export function textoPagos(): string {
  return `Recibimos efectivo, transferencia y tarjeta 💳\nLa transferencia la puedes hacer desde Nequi, Daviplata o cualquier banco a nuestra llave Bre-B ${LLAVE_TRANSFERENCIA} (Pizzería Horebs).\nAl terminar tu pedido eliges cómo pagar.`;
}

// El 6 dic 2026 el modelo dijo que el envío gratis "aplica bajo ciertas
// condiciones". No hay envío gratis: solo el combo trae el domicilio.
export function textoEnvioGratis(): string {
  return `No tenemos envío gratis 🛵 El domicilio cuesta ${pesos(COSTO_DOMICILIO_DEFAULT)} en ${COBERTURA_DOMICILIO}; el único que lo trae incluido es el Combo Personal.`;
}

export function textoTelefono(): string {
  return `Claro 📞 Puedes llamarnos al ${TELEFONO_NEGOCIO}. Y si prefieres, aquí mismo te tomo el pedido 🍕`;
}

// El 11 dic 2026 el modelo contestó "Estamos en el barrio Los Olivos": no hay
// barrio en ningún dato del negocio, solo la dirección y "al sur".
export function textoBarrio(): string {
  return `Estamos en la ${DIRECCION_CON_ZONA} 📍 No te sé decir el barrio, pero con esa dirección nos ubicas en el mapa.`;
}

export function textoTitularLlave(): string {
  return `La llave Bre-B ${LLAVE_TRANSFERENCIA} está a nombre de ${TITULAR_LLAVE} (dueño de Pizzería Horebs) ✅ Cuando transfieras, mándame el comprobante por aquí.`;
}

// "Retirarla manito" (11 dic 2026) recibió el menú sin una palabra sobre el retiro.
export function textoRetiro(): string {
  return `¡Claro! Puedes recoger tu pedido en la ${DIRECCION_CON_ZONA} 📍 Elige lo que quieras y te lo dejo listo 🍕`;
}

export function textoEmpleo(): string {
  return `Gracias por tu interés 🙌 Para temas de trabajo escríbenos directamente al ${TELEFONO_NEGOCIO} y te atienden.`;
}

export function textoMitadYMitad(): string {
  return 'Sí, puedes pedir una pizza de dos sabores distintos en cualquier tamaño 🍕\nSe cobra el precio del sabor de mayor valor. Dime qué dos sabores y qué tamaño quieres y te confirmo el valor.';
}

export function textoSaludo(): string {
  return '¡Hola! 👋 Soy el asistente virtual de Pizzería Horebs 🍕 ¿Qué se te antoja?\nSi prefieres una persona, escribe "humano".';
}

type TextoFijo = (ahora: Date, consulta: string) => string;

const TEXTOS = new Map<IntencionFija, TextoFijo>([
  ['saludo', textoSaludo],
  ['descuento', textoDescuento],
  ['horario', textoHorarioFijo],
  [
    'horarioUbicacion',
    (ahora) => `${textoHorarioFijo(ahora)}\n${textoUbicacion()}`,
  ],
  ['ubicacion', textoUbicacion],
  ['whatsapp', textoWhatsapp],
  ['domicilio', textoDomicilio],
  ['tamanos', (_ahora, consulta) => textoTamanos(consulta)],
  ['pagos', textoPagos],
  ['mitad', textoMitadYMitad],
  ['gracias', textoGracias],
  ['linkPago', textoLinkPago],
  ['envioGratis', textoEnvioGratis],
  ['telefono', textoTelefono],
  ['barrio', textoBarrio],
  ['titularLlave', textoTitularLlave],
  ['empleo', textoEmpleo],
  ['retiro', textoRetiro],
]);

/** El texto fijo de una intención; null en las que no son un texto (menú, pedir, precios, humano). */
export function textoDeIntencion(
  intencion: IntencionFija,
  ahora: Date,
  consulta = '',
): string | null {
  return TEXTOS.get(intencion)?.(ahora, consulta) ?? null;
}

const dice =
  (...reglas: RegExp[]) =>
  (t: string): boolean =>
    reglas.every((r) => r.test(t));

const PALABRA_WHATSAPP = /\b(whatsapp|whatsap|wasap|wsp|wpp|wp|watsap|whats)\b/;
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
function pideWhatsapp(t: string): boolean {
  if (NO_ES_CONTACTO.test(t)) return false;
  return (
    PALABRA_WHATSAPP.test(t) ||
    SOLO_CONTACTO.test(t) ||
    (PALABRA_NUMERO.test(t) && PIDE_EL_DATO.test(t))
  );
}

// La dirección del cliente ("Dirección | Carrera 20 14D 18 | Coquivacoa",
// "calle 44 bis 7-72 por el callejón donde está…") no pregunta la del local:
// el 26 y el 27 nov 2026 el bot le contestó con la dirección de la pizzería.
const VIA_O_PLACA = /\b(calle|cl|cll|carrera|cra|kra|kr|cr)\b|#|\d+ ?- ?\d+/;

/** El mensaje trae una dirección escrita, no una pregunta por la del local. */
export function tieneFormaDeDireccion(t: string): boolean {
  return VIA_O_PLACA.test(t) || (/\bbarrio\b/.test(t) && /\d/.test(t));
}

// "Acomo el domicilio", "esa no es domicilio", "con el domi incluido cierto".
const DOMICILIO_SUELTO =
  /\b(a ?como|no es) (es )?(el )?domi(cilio)?\b|\bdomi(cilio)? incluid\w*\b/;

const REGLAS: [IntencionFija, (t: string) => boolean][] = [
  ['linkPago', (t) => /checkout\.bold\.co/.test(t)],
  [
    'titularLlave',
    (t) =>
      /\b(a nombre de quien|titular|de quien es|quien es el dueno)\b/.test(t) &&
      /\b(llave|cuenta|nequi|daviplata|transferencia|transferir|brebe|numero)\b/.test(
        t,
      ),
  ],
  [
    'empleo',
    (t) =>
      /\b(vacantes?|empleos?|hoja de vida|trabajadores|contratando|contratan|ofrecen trabajo|tienen trabajo)\b|\b(necesitan|buscan|requieren) (personal|empleados|gente|domiciliarios?|cocineros?|meseros?|trabajadores)\b/.test(
        t,
      ),
  ],
  [
    'retiro',
    (t) =>
      /\b(retirar\w*|recoger\w*|recojo|(paso|voy|iria|ire) (por|a recoger)(la|lo|el|ella)?)\b/.test(
        t,
      ) && !tieneFormaDeDireccion(t),
  ],
  [
    'barrio',
    (t) =>
      !tieneFormaDeDireccion(t) &&
      !/\b(ubicad\w*|hubicad\w*|estan)\b/.test(t) &&
      /\b(que|cual|en que) barrio\b|\bbarrio (es|queda|esta)\b/.test(t),
  ],
  [
    'humano',
    dice(
      /\b(humano|asesor|agente|una persona|alguien del equipo|hablar con (alguien|una persona|un humano)|alguien con (quien|el que) (pueda |puedo )?(chatear|hablar|escribir))\b/,
    ),
  ],
  ['whatsapp', pideWhatsapp],
  [
    'envioGratis',
    (t) =>
      /\bgratis\b/.test(t) && /\b(envio\w*|domi(cilio)?s?|delivery)\b/.test(t),
  ],
  [
    'descuento',
    dice(
      /\b(descuento|descuentos|promo\w*|cupon\w*|oferta\w*|rebaja\w*|20 ?%|20 por ?ciento)\b/,
    ),
  ],
  [
    'pedir',
    dice(/\b(hacer (un |mi )?pedido|quiero pedir|ordenar|encargar)\s*$/),
  ],
  [
    'menu',
    dice(
      /\b(menu|carta|catalogo|que (venden|tienen|manejan|hay para|ofrece|ofrecen)|que pizzas (tienen|hay))\b/,
    ),
  ],
  [
    'domicilio',
    (t) =>
      DOMICILIO_SUELTO.test(t) ||
      (/\b(domicilio|envio|llegan|reparten)\b/.test(t) &&
        /\b(cuanto|costo|valor|sale|cuesta|barrios?|zonas?|cubren|cobertura|cobran|casa)\b/.test(
          t,
        )) ||
      (/\b(cuanto|costo|valor)\b/.test(t) && /\b(domicilio|envio)\b/.test(t)) ||
      /\b(que|cuales) (zonas|barrios|sectores) (cubren|llegan|reparten)\b/.test(
        t,
      ) ||
      // La pregunta sugerida de Meta; en Messenger la contestaba el modelo.
      /\b(area|zona) de (entrega|cobertura|domicilios?)\b/.test(t),
  ],
  ['precios', dice(/\b(precio|precios|cuanto (cuesta|vale|valen|sale|es))\b/)],
  [
    'horarioUbicacion',
    (t) => /\bhorario\b/.test(t) && /\b(ubicacion|direccion)\b/.test(t),
  ],
  [
    'horario',
    dice(
      /\b(horario|a que hora (abren|cierran|atienden|abre|cierra)|hasta (que|q) horas?|laboran|abren|cierran|atienden|(hay|tienen|tiene) servicio|estan (abiertos|atendiendo|trabajando)|ya abrieron)\b/,
    ),
  ],
  [
    'ubicacion',
    (t) =>
      !tieneFormaDeDireccion(t) &&
      /^(indicaciones|referencias?)[?.!]*$|\b(direccion|direcion|ubicacion|ubicad\w*|hubicad\w*|donde (estan|quedan|se encuentran|queda|es)\b|por donde (queda|es|estan)\b|en que parte|como llego|(frente|cerca) (a|al|de|del) .*\?)/.test(
        t,
      ),
  ],
  [
    // "Cuantas posiciones trae la grande" (7 dic 2026) es porciones mal escrito.
    'tamanos',
    dice(
      /\b(porcion\w*|posicion\w*|pedazos?|tajadas?|tamanos?|centimetros?|cuanto mide|de cuanto es la|cuantas personas|para cuantas|alcanza para|rinde|sirve para)\b/,
    ),
  ],
  [
    'pagos',
    dice(
      /\b(como (pago|se paga|transfiero|puedo pagar)|medios? de pago|formas? de pago|metodos? de pago|aceptan|nequi|daviplata|brebe)\b/,
    ),
  ],
];

const PALABRAS_SALUDO = new Set([
  'hola',
  'holi',
  'ola',
  'hey',
  'buenas',
  'buenos',
  'buen',
  'saludos',
  'iniciar',
]);
const MAX_PALABRAS_SALUDO = 2;
// "Hola buenas noches": más largo, pero todo es saludo.
const PALABRAS_DE_CORTESIA = new Set(['tardes', 'noches', 'dias', 'dia']);

/** "hola", "buenas tardes", "buen día": un saludo de una o dos palabras. */
function esSaludo(t: string): boolean {
  const palabras = t.replace(/[!.]/g, '').split(' ').filter(Boolean);
  if (!PALABRAS_SALUDO.has(palabras.at(0) ?? '')) return false;
  return (
    palabras.length <= MAX_PALABRAS_SALUDO ||
    palabras.every((p) => PALABRAS_SALUDO.has(p) || PALABRAS_DE_CORTESIA.has(p))
  );
}

function esPreguntaMitad(t: string): boolean {
  return (
    /\b(mitad|dos sabores)\b/.test(t) &&
    t.length <= MAX_LARGO_PREGUNTA_MITAD &&
    /\?|\b(se puede|puede|puedo|pueden|es posible)\b/.test(t)
  );
}

// Estas se contestan aunque el mensaje sea largo: pasan primero.
const SIEMPRE: IntencionFija[] = [
  'linkPago',
  'humano',
  'whatsapp',
  'descuento',
];
// En un mensaje largo que ya trae una de SIEMPRE, también se contestan
// estas preguntas de dato fijo (precios, domicilio…) en vez de ignorarlas.
const INFORMATIVAS: IntencionFija[] = [
  'precios',
  'domicilio',
  'ubicacion',
  'horario',
  'tamanos',
];

const GRACIAS =
  /^(muchas |mil )?(gracias|grasias|grasia|gracia|ok|okey|oki|vale|listo|dale|perfecto|bueno)( (gracias|muchas gracias|mil gracias|amigo|amiga|mi vida))?[!.]*$/;

// El mensaje precargado de los anuncios. El 3 dic 2026 el modelo lo contestó
// ofreciendo "créditos, ahorros y tarjetas".
const PALABRAS_PIDE_INFORMACION = new Set(
  'hola buenas buenos buen dia dias tardes noches me quiero quisiera necesito deseo gustaria das dan da regala regalas regalan recibir saber mas por favor porfa porfavor informacion info'.split(
    ' ',
  ),
);

/** "Hola, quiero más información": pide información sin decir de qué. */
function pideInformacion(t: string): boolean {
  if (esBotonDelAnuncioChatear(t)) return true;
  const palabras = t
    .replace(/[!?.,]/g, ' ')
    .split(' ')
    .filter(Boolean);
  return (
    palabras.some((p) => p === 'info' || p === 'informacion') &&
    palabras.every((p) => PALABRAS_PIDE_INFORMACION.has(p))
  );
}

/** La intención del mensaje, o null si no es de las que se contestan con texto fijo. */
export function detectarIntencion(texto: string): IntencionFija | null {
  return detectarIntenciones(texto).at(0) ?? null;
}

/**
 * Todas las preguntas de texto fijo que trae el mensaje (máximo dos), en el
 * orden de REGLAS. Vacío si ninguna aplica y debe responder el modelo.
 */
export function detectarIntenciones(texto: string): IntencionFija[] {
  const t = normalizar(texto);
  const esApertura = t.length <= MAX_LARGO_SALUDO && esSaludo(t);
  if (esApertura || pideInformacion(t)) return ['saludo'];
  if (esPedidoGrande(t)) return ['humano'];
  if (t.length <= MAX_LARGO_GRACIAS && GRACIAS.test(t)) return ['gracias'];
  if (esPreguntaMitad(t)) return ['mitad'];
  const corto = t.length <= MAX_LARGO_PREGUNTA;
  const halladas = REGLAS.filter(
    ([intencion, regla]) => (corto || SIEMPRE.includes(intencion)) && regla(t),
  ).map(([intencion]) => intencion);
  if (!corto && halladas.length > 0) {
    halladas.push(
      ...REGLAS.filter(
        ([intencion, regla]) => INFORMATIVAS.includes(intencion) && regla(t),
      ).map(([intencion]) => intencion),
    );
  }
  return [...new Set(halladas)].slice(0, MAX_INTENCIONES);
}
