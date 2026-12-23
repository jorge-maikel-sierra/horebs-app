import { montoDe } from './monto-bot';

/**
 * Preguntas de WhatsApp que se repiten (muchas son las sugeridas del anuncio)
 * y se contestan sin el modelo. Salen de las conversaciones del 1 y 2 dic 2026.
 */
export type IntencionWhatsapp =
  | 'urgencia'
  | 'comboCambios'
  | 'factura'
  | 'descuentoVolumen'
  | 'menu'
  | 'tiempo'
  | 'cobertura'
  | 'combo'
  | 'precios'
  | 'precioConDomicilio';

// Un mensaje más largo trae datos de un pedido, no una sola pregunta.
const MAX_LARGO_CONSULTA = 140;

export function normalizarConsulta(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9?.!\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// Alguien esperando en la puerta, un pedido que no llega, una queja por la
// demora (16 dic 2026: "casi dos horas es fatal" recibió una disculpa del
// modelo) o quien no puede leer: va a una persona de inmediato.
const URGENCIA =
  /\bestoy (aqui )?afuera\b|\bnada (que|q) llega\b|\bno (me )?ha llegado\b|\bpedido (nada|no) (que |q )?llega\b|\bpedido lo (realice|hice|pedi) a las\b|\bno se leer\b|^(que|q) mal[.!]*$|\b(se )?demor\w+ (demasiado|mucho)\b|\bcasi (dos|2) horas\b|\b(pesimo|mal|horrible) servicio\b|\bes fatal\b|\b(hice|realice|pedi|pague|pago)\b.*\bhace (aproximadamente |como |mas de |casi )?(una|1|2|dos|\d+) horas?\b|\baun no (ha )?(llega|llegado|viene|vienen|salio)\b|\bnada que (viene|vienen)\b|\bsigo esperando\b|\bllevo (mas de )?(una|1|2|dos|\d+) horas?\b|^(esta|estan) cerrados?[.!]*$/;

const REGLAS: [IntencionWhatsapp, (t: string) => boolean][] = [
  // Una empresa pidió factura con NIT 8 veces en el chat (16 dic 2026) y nadie
  // le dijo desde el inicio que se entrega comprobante, no factura electrónica.
  ['factura', (t) => /\b(factura\w*|facturacion|facturar)\b/.test(t)],
  [
    'comboCambios',
    (t) =>
      /\bcombo\b/.test(t) &&
      /\b(personaliz\w*|cambi\w*|adicional\w*|agreg\w*|quitar\w*|mitad)\b/.test(
        t,
      ),
  ],
  [
    'descuentoVolumen',
    (t) =>
      /\bdescuentos?\b/.test(t) &&
      /\b(pedidos? grandes?|cantidad|volumen|al por mayor)\b/.test(t),
  ],
  [
    // Quien pide "el link del catálogo" recibe el catálogo dentro del chat.
    'menu',
    (t) =>
      /\b(link|enlace|pagina|url)\b/.test(t) &&
      /\b(catalogo|menu|carta)\b/.test(t),
  ],
  [
    'tiempo',
    (t) =>
      /\b(cuanto|que|q) (tiempo )?(se )?(demora\w*|tarda\w*|de mora)\b|\btiempo (de |se )?(entrega|demora|mora|espera)\b/.test(
        t,
      ),
  ],
  [
    'cobertura',
    (t) => /\b(area|zona) de (entrega|cobertura|domicilios?)\b/.test(t),
  ],
  [
    // "¿La horebs especial mediana con domicilio?", "Que vale con domicilio".
    'precioConDomicilio',
    (t) =>
      /\b(con|mas|y) (el )?domi(cilio)?\b/.test(t) &&
      !/\b(incluid\w*|gratis|combo)\b/.test(t),
  ],
  ['combo', (t) => /\b(combos?|vombo|promo|promos|promocion\w*)\b/.test(t)],
  [
    'precios',
    (t) =>
      montoDe(t) !== null ||
      (/\b(precio|precios|valor|vale|valen|cuesta|cuestan|costo|costos|cuanto (sale|es))\b/.test(
        t,
      ) &&
        !/\b(domicilio|envio|total|todo|mitad|adicional\w*|pedido)\b/.test(t)),
  ],
];

export function intencionWhatsapp(texto: string): IntencionWhatsapp | null {
  const t = normalizarConsulta(texto);
  if (URGENCIA.test(t)) return 'urgencia';
  if (t.length > MAX_LARGO_CONSULTA) return null;
  return REGLAS.find(([, regla]) => regla(t))?.[0] ?? null;
}
