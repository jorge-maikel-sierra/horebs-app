// Tipos y reglas puras del catálogo del POS (sin React, fáciles de probar).

export type Variante = {
  id: string;
  nombre: string;
  precio: number;
  precio_oferta: number | null;
};

export type Producto = {
  id: string;
  nombre: string;
  descripcion: string | null;
  imagen_url: string | null;
  destacado: boolean;
  categoria_id: string;
  variantes: Variante[];
};

export type Categoria = { id: string; nombre: string; orden: number };

export const TAMANOS = ['Personal', 'Mediana', 'Grande'] as const;
export type Tamano = (typeof TAMANOS)[number];

export type FiltroCategoria =
  | 'todas'
  | 'pizzas'
  | 'bebidas'
  | 'combos'
  | 'adiciones'
  | 'favoritos';

export const FILTROS_CATEGORIA: { id: FiltroCategoria; etiqueta: string }[] = [
  { id: 'todas', etiqueta: 'Todas' },
  { id: 'pizzas', etiqueta: 'Pizzas' },
  { id: 'bebidas', etiqueta: 'Bebidas' },
  { id: 'combos', etiqueta: 'Combos' },
  { id: 'adiciones', etiqueta: 'Adiciones' },
  { id: 'favoritos', etiqueta: 'Favoritos' },
];

const PREFIJO_ADICIONAL = 'Adicional: ';

export function precioVariante(v: Variante): number {
  return v.precio_oferta ?? v.precio;
}

export function esAdicional(p: Producto): boolean {
  return p.nombre.startsWith(PREFIJO_ADICIONAL);
}

export function nombreAdicional(p: Producto): string {
  return esAdicional(p) ? p.nombre.slice(PREFIJO_ADICIONAL.length) : p.nombre;
}

export function esCombo(p: Producto): boolean {
  return p.nombre.toLowerCase().startsWith('combo');
}

/** Una pizza es el producto cuyas variantes son los tres tamaños. */
export function esPizza(p: Producto): boolean {
  if (esAdicional(p) || esCombo(p)) return false;
  return TAMANOS.every((t) => p.variantes.some((v) => v.nombre === t));
}

export function varianteDeTamano(p: Producto, t: Tamano): Variante | null {
  return p.variantes.find((v) => v.nombre === t) ?? null;
}

/** "Pizza Hawaiana" → "Hawaiana", para tarjetas y comandas compactas. */
export function nombreCorto(p: Producto): string {
  return p.nombre.replace(/^Pizza (de )?/i, '');
}

export function coincideFiltro(
  p: Producto,
  filtro: FiltroCategoria,
  categorias: Categoria[],
): boolean {
  const categoria = categorias.find((c) => c.id === p.categoria_id)?.nombre;
  switch (filtro) {
    case 'todas':
      return !esAdicional(p);
    case 'pizzas':
      return esPizza(p);
    case 'bebidas':
      return categoria === 'Bebidas';
    case 'combos':
      return esCombo(p);
    case 'adiciones':
      return esAdicional(p);
    case 'favoritos':
      return p.destacado;
  }
}

function normalizar(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '');
}

export function coincideBusqueda(p: Producto, q: string): boolean {
  const buscado = normalizar(q.trim());
  if (!buscado) return true;
  return normalizar(`${p.nombre} ${p.descripcion ?? ''}`).includes(buscado);
}

/** Precio mostrado en la tarjeta: el del tamaño elegido o el menor ("Desde"). */
export function precioTarjeta(
  p: Producto,
  tamano: Tamano | 'todos',
): { precio: number | null; desde: boolean } {
  if (tamano !== 'todos') {
    const v = varianteDeTamano(p, tamano);
    return { precio: v ? precioVariante(v) : null, desde: false };
  }
  const precios = p.variantes.map(precioVariante);
  if (precios.length === 0) return { precio: null, desde: false };
  return { precio: Math.min(...precios), desde: precios.length > 1 };
}
