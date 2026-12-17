export type NivelInsumo = 'negativo' | 'bajo' | 'ok';

/** El stock en el mínimo ya cuenta como bajo: es el momento de reponer. */
export function nivelInsumo(stock: number, minimo: number): NivelInsumo {
  if (stock < 0) return 'negativo';
  if (stock <= minimo) return 'bajo';
  return 'ok';
}

/**
 * Escala de la barra: el mínimo queda siempre a la mitad, así se lee igual
 * un insumo de 500 g que uno de 20 kg. Sin mínimo, la barra va llena si hay.
 */
export function proporcionNivel(stock: number, minimo: number): number {
  if (stock <= 0) return 0;
  if (minimo <= 0) return 1;
  return Math.min(stock / (minimo * 2), 1);
}

/** Más urgente primero: negativos, luego los más cerca de quedarse sin nada. */
export function compararUrgencia(
  a: { stock_actual_g: number; stock_minimo_g: number; nombre: string },
  b: { stock_actual_g: number; stock_minimo_g: number; nombre: string },
): number {
  const ra = a.stock_minimo_g > 0 ? a.stock_actual_g / a.stock_minimo_g : Infinity;
  const rb = b.stock_minimo_g > 0 ? b.stock_actual_g / b.stock_minimo_g : Infinity;
  if (ra !== rb) return ra - rb;
  return a.nombre.localeCompare(b.nombre, 'es');
}
