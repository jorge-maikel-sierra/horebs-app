/**
 * El POS guarda el detalle de cada pizza en `notas`, una línea por pizza:
 * `1× ½ Hawaiana / ½ Pepperoni Grande · + Borde de queso (toda la pizza) ·
 * Quitar/cambiar: sin cebolla · Cocción: bien cocida · Obs.: cortar en 8`.
 * Aquí se lee ese texto para que el correo lo muestre ordenado; lo que no
 * tenga esa forma (descuentos, notas sueltas) queda como nota normal.
 */

export interface DetallePizza {
  cantidad: number;
  tamano: string;
  /** Primer sabor; en una pizza de un solo sabor, el único. */
  sabor1: string;
  sabor2: string | null;
  adicionales: string[];
  quitar: string | null;
  coccion: string | null;
  observaciones: string | null;
}

export interface NotasInterpretadas {
  pizzas: DetallePizza[];
  otras: string[];
}

const CABECERA = /^(\d+)× (.+) (Personal|Mediana|Grande)$/;
const PREFIJO_ADICIONAL = '+ ';
const MITADES = /^½ (.+?) \/ ½ (.+)$/;
const SEPARADOR = ' · ';

function conPrefijo(partes: string[], prefijo: string): string | null {
  const hallada = partes.find((p) => p.startsWith(prefijo));
  return hallada ? hallada.slice(prefijo.length).trim() : null;
}

function leerPizza(linea: string): DetallePizza | null {
  const [cabecera, ...partes] = linea.trim().split(SEPARADOR);
  const m = CABECERA.exec(cabecera);
  if (!m) return null;
  const [, cantidad, nombre, tamano] = m;
  const mitades = MITADES.exec(nombre);
  return {
    cantidad: Number(cantidad),
    tamano,
    sabor1: mitades ? mitades[1] : nombre,
    sabor2: mitades ? mitades[2] : null,
    adicionales: partes
      .filter((p) => p.startsWith(PREFIJO_ADICIONAL))
      .map((p) => p.slice(PREFIJO_ADICIONAL.length).trim()),
    quitar: conPrefijo(partes, 'Quitar/cambiar: '),
    coccion: conPrefijo(partes, 'Cocción: '),
    observaciones: conPrefijo(partes, 'Obs.: '),
  };
}

export function interpretarNotas(notas: string | null): NotasInterpretadas {
  const resultado: NotasInterpretadas = { pizzas: [], otras: [] };
  for (const linea of (notas ?? '').split('\n')) {
    if (linea.trim() === '') continue;
    const pizza = leerPizza(linea);
    if (pizza) resultado.pizzas.push(pizza);
    else resultado.otras.push(linea.trim());
  }
  return resultado;
}

/** Las mismas líneas para la versión de texto plano del correo. */
export function textoDePizza(p: DetallePizza): string[] {
  const titulo = p.sabor2
    ? `${p.cantidad}× Pizza ${p.tamano} mitad y mitad`
    : `${p.cantidad}× ${p.sabor1} ${p.tamano}`;
  const lineas = [titulo];
  if (p.sabor2) {
    lineas.push(`  Primer sabor: ${p.sabor1}`, `  Segundo sabor: ${p.sabor2}`);
  }
  for (const a of p.adicionales) lineas.push(`  Adicional: ${a}`);
  if (p.quitar) lineas.push(`  Quitar / sustituir: ${p.quitar}`);
  if (p.coccion) lineas.push(`  Cocción: ${p.coccion}`);
  if (p.observaciones) lineas.push(`  Observaciones: ${p.observaciones}`);
  return lineas;
}
