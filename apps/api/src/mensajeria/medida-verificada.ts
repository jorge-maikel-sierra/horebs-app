import { MEDIDAS_TAMANO } from './tamanos-pizza';

/**
 * Las porciones y los centímetros de cada tamaño salen del negocio (6/24,
 * 8/30 y 12/40). El 14 dic 2026 el modelo dijo "así te queda de 10 porciones"
 * para la grande y "la mediana alcanza para 2 a 3 personas": nada de eso está
 * en ningún dato, y el verificador de precios no lo veía.
 */
const PORCIONES_ESCRITAS =
  /\b(\d{1,2})\s*(porciones|pedazos|tajadas|rebanadas)\b/gi;
const CENTIMETROS_ESCRITOS = /\b(\d{2})\s*(cm|centimetros|centímetros)\b/gi;
// "alcanza para 2 a 3 personas", "comen 4 personas", "para unas 3 personas".
const CAPACIDAD_ESCRITA =
  /\b(alcanza|rinde|sirve|comen|come|da)\b[^.\n]{0,40}\bpersonas?\b|\bpara (unas? )?\d+( a \d+)? personas\b/i;

/** Qué medida o capacidad inventa la respuesta; null si todo es de un tamaño real. */
export function medidaNoVerificada(texto: string): string | null {
  const porciones = new Set(MEDIDAS_TAMANO.map((m) => m.porciones));
  const centimetros = new Set(MEDIDAS_TAMANO.map((m) => m.centimetros));
  const mala = [...texto.matchAll(PORCIONES_ESCRITAS)].find(
    (m) => !porciones.has(Number(m[1])),
  );
  if (mala) return `${mala[1]} porciones`;
  const malaCm = [...texto.matchAll(CENTIMETROS_ESCRITOS)].find(
    (m) => !centimetros.has(Number(m[1])),
  );
  if (malaCm) return `${malaCm[1]} cm`;
  return CAPACIDAD_ESCRITA.test(texto) ? 'personas por pizza' : null;
}
