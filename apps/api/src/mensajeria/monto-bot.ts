/** "la de 20", "una de 15 mil", "50 mil pesos una pizza": pide por el precio. */

const DE_MONTO = /\b(?:una|la) de (\d+)( mil\b| 000\b)?/;
const MONTO_ANTES = /\b(\d+) (?:mil|000)(?: pesos)? (?:un|una) pizza/;
const PORCIONES_GRANDE = 12;
const CM_PERSONAL = 24;
const CM_MEDIANA = 30;
const CM_GRANDE = 40;
// Sin "mil", estos números son porciones o centímetros, no plata.
const MEDIDAS = new Set([PORCIONES_GRANDE, CM_PERSONAL, CM_MEDIANA, CM_GRANDE]);
const MIN_EN_MILES = 10;
const MIL = 1000;
const MAX_LARGO = 90;
// "¿Cuántas porciones trae la de 20 personal?" pregunta el tamaño, no el precio.
const PREGUNTA_TAMANO =
  /\b(porcion\w*|posicion\w*|pedazos?|tajadas?|centimetros?|mide|alcanza)\b/;
const ES_DIRECCION = /\b(calle|cll|cl|carrera|cra|cr|barrio)\b/;

function enPesos(numero: number, conMiles: boolean): number | null {
  if (numero >= MIL) return numero;
  if (conMiles) return numero * MIL;
  if (numero < MIN_EN_MILES || MEDIDAS.has(numero)) return null;
  return numero * MIL;
}

/** El precio en pesos que nombra un texto ya normalizado; null si no pide por precio. */
export function montoDe(t: string): number | null {
  if (t.length > MAX_LARGO) return null;
  if (ES_DIRECCION.test(t) || PREGUNTA_TAMANO.test(t)) return null;
  const antes = MONTO_ANTES.exec(t);
  if (antes) return enPesos(Number(antes[1]), true);
  const despues = DE_MONTO.exec(t);
  if (!despues) return null;
  return enPesos(Number(despues[1]), despues[2] !== undefined);
}
