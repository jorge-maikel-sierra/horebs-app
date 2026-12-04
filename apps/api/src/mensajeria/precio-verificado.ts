/**
 * Un precio que el modelo escribe tiene que haber salido de algún lado: de
 * una herramienta, del prompt, de lo que ya dijeron el bot o el equipo, o de
 * lo que escribió el cliente. El 3 dic 2026 el modelo cotizó una mediana en
 * "$200", después en $30.000 y después en $48.000 (cobró el maíz como
 * adicional) sin llamar ninguna herramienta.
 */

const MIL = 1000;

// "$30.000", "$ 9,000", "$200", "48.000 pesos", "21 mil".
const PRECIO_ESCRITO =
  /\$\s?(\d[\d.,]*\d|\d)|\b(\d[\d.]*\d)\s?pesos\b|\b(\d{1,3})\s?mil\b/gi;

// En las fuentes vale cualquier número: las herramientas devuelven 30000 o $30.000.
const NUMERO_FUENTE = /\d[\d.,]*/g;
const MILES_FUENTE = /\b(\d{1,3}) ?mil\b/gi;

function entero(digitos: string): number {
  return Number(digitos.replace(/[.,]/g, ''));
}

/** Los precios en pesos que nombra una respuesta del modelo. */
export function preciosEscritos(texto: string): number[] {
  return [...texto.matchAll(PRECIO_ESCRITO)].map((m) =>
    m[3] !== undefined ? entero(m[3]) * MIL : entero(m[1] ?? m[2]),
  );
}

function montosDe(fuentes: string[]): Set<number> {
  const montos = new Set<number>();
  for (const fuente of fuentes) {
    for (const m of fuente.matchAll(NUMERO_FUENTE)) montos.add(entero(m[0]));
    for (const m of fuente.matchAll(MILES_FUENTE)) {
      montos.add(entero(m[1]) * MIL);
    }
  }
  return montos;
}

/** El primer precio de la respuesta que no aparece en ninguna fuente; null si todos salen de alguna. */
export function precioNoVerificado(
  texto: string,
  fuentes: string[],
): number | null {
  const precios = preciosEscritos(texto);
  if (precios.length === 0) return null;
  const conocidos = montosDe(fuentes);
  return precios.find((p) => !conocidos.has(p)) ?? null;
}
