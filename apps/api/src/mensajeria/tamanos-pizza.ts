/**
 * Tamaños de pizza (CLAUDE.md, sección 2): de acá salen el texto que recibe
 * el modelo con obtener_tamanos_pizza y las porciones que muestra el bot de
 * Messenger e Instagram junto a cada precio.
 */
export interface MedidaTamano {
  nombre: 'Personal' | 'Mediana' | 'Grande';
  porciones: number;
  centimetros: number;
}

const PORCIONES_PERSONAL = 6;
const PORCIONES_MEDIANA = 8;
const PORCIONES_GRANDE = 12;
const CM_PERSONAL = 24;
const CM_MEDIANA = 30;
const CM_GRANDE = 40;

export const MEDIDAS_TAMANO: MedidaTamano[] = [
  {
    nombre: 'Personal',
    porciones: PORCIONES_PERSONAL,
    centimetros: CM_PERSONAL,
  },
  { nombre: 'Mediana', porciones: PORCIONES_MEDIANA, centimetros: CM_MEDIANA },
  { nombre: 'Grande', porciones: PORCIONES_GRANDE, centimetros: CM_GRANDE },
];

export const TEXTO_TAMANOS = MEDIDAS_TAMANO.map(
  (m) =>
    `${m.nombre}: ${m.porciones} porciones, ${m.centimetros} centímetros de diámetro.`,
).join(' ');

function normalizar(texto: string): string {
  return texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
}

/** La medida de una variante ("Mediana" → 8 porciones, 30 cm); undefined si no es un tamaño de pizza. */
export function medidaDe(nombreVariante: string): MedidaTamano | undefined {
  const n = normalizar(nombreVariante);
  return MEDIDAS_TAMANO.find((m) => normalizar(m.nombre) === n);
}

/** Los tamaños que nombra el cliente ("la mediana", "la de 40"). */
export function tamanosMencionados(texto: string): MedidaTamano[] {
  const palabras = new Set(
    normalizar(texto)
      .replace(/(\d+)\s*cm\b/g, '$1')
      .split(/[^a-z0-9]+/),
  );
  // "Familiar" y "gigante" (8 chats del 9 al 11 dic 2026) son la Grande: no hay
  // un tamaño mayor, y sin esto el bot solo mostraba el Personal.
  const grande = ALIAS_GRANDE.some((a) => palabras.has(a));
  return MEDIDAS_TAMANO.filter(
    (m) =>
      palabras.has(normalizar(m.nombre)) ||
      palabras.has(String(m.centimetros)) ||
      (grande && m.nombre === 'Grande'),
  );
}

const ALIAS_GRANDE = ['familiar', 'gigante', 'extragrande', 'jumbo'];

/** El cliente pidió un tamaño que no existe pero equivale a la Grande. */
export function pideTamanoFamiliar(texto: string): boolean {
  return normalizar(texto)
    .split(/[^a-z0-9]+/)
    .some((p) => ALIAS_GRANDE.includes(p));
}

/** El primer tamaño que nombra el cliente; undefined si no nombra ninguno. */
export function tamanoMencionado(texto: string): MedidaTamano | undefined {
  return tamanosMencionados(texto).at(0);
}

/**
 * Los tamaños que hay que contestar: solo los que preguntó, o todos si no
 * nombró ninguno (dueño, 3 dic 2026: preguntar por la personal no trae las otras).
 */
export function medidasPedidas(texto: string): MedidaTamano[] {
  const nombradas = tamanosMencionados(texto);
  return nombradas.length > 0 ? nombradas : MEDIDAS_TAMANO;
}
