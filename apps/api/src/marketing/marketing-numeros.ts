const CIEN = 100;
const DECIMALES = 10;
const MITAD = 2;

export function redondear(valor: number): number {
  return Math.round(valor * DECIMALES) / DECIMALES;
}

/** null cuando no hay base: "sin dato" no es cero. */
export function promedio(suma: number, cantidad: number): number | null {
  return cantidad > 0 ? redondear(suma / cantidad) : null;
}

export function porcentaje(parte: number, total: number): number | null {
  return total > 0 ? redondear((parte / total) * CIEN) : null;
}

export function sumar<T>(lista: T[], valor: (x: T) => number): number {
  return lista.reduce((s, x) => s + valor(x), 0);
}

export function mediana(valores: number[]): number | null {
  if (valores.length === 0) return null;
  const orden = [...valores].sort((a, b) => a - b);
  const centro = Math.floor(orden.length / MITAD);
  const impar = orden.length % MITAD === 1;
  const alto = orden.at(centro) ?? 0;
  return redondear(impar ? alto : (alto + (orden.at(centro - 1) ?? 0)) / MITAD);
}
