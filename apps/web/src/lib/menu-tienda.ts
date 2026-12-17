export type Variante = {
  id: string;
  nombre: string;
  precio: number;
  precio_oferta: number | null;
};

export type ProductoTienda = {
  id: string;
  nombre: string;
  descripcion: string | null;
  imagen_url: string | null;
  slug: string | null;
  ventas_historicas: number | null;
  variantes: Variante[];
};

// Tamaños confirmados por el negocio (CLAUDE.md, sección 2).
export const TAMANOS = [
  { nombre: 'Personal', porciones: 6, cm: 24 },
  { nombre: 'Mediana', porciones: 8, cm: 30 },
  { nombre: 'Grande', porciones: 12, cm: 40 },
] as const;

const PREFIJO_ADICIONAL = 'Adicional: ';
const PREFIJO_SABOR = 'Sabor ';

const ordenTamano = (v: Variante) => TAMANOS.findIndex((t) => t.nombre === v.nombre);

export const precioVigente = (v: Variante) => v.precio_oferta ?? v.precio;

export const esAdicional = (p: ProductoTienda) => p.nombre.startsWith(PREFIJO_ADICIONAL);

const conMayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

/** Nombre para mostrar. El carrito y la medición siguen usando el del catálogo. */
export const nombreVisible = (p: ProductoTienda) =>
  esAdicional(p) ? p.nombre.slice(PREFIJO_ADICIONAL.length) : p.nombre;

export const nombreOpcion = (v: Variante) =>
  v.nombre.startsWith(PREFIJO_SABOR)
    ? conMayuscula(v.nombre.slice(PREFIJO_SABOR.length))
    : v.nombre;

export const seVendePorTamano = (p: ProductoTienda) =>
  p.variantes.length > 0 && p.variantes.every((v) => ordenTamano(v) !== -1);

/** El catálogo no garantiza el orden: hay pizzas que llegan con Grande antes que Mediana. */
export const variantesOrdenadas = (p: ProductoTienda) =>
  seVendePorTamano(p)
    ? [...p.variantes].sort((a, b) => ordenTamano(a) - ordenTamano(b))
    : p.variantes;

export function leyendaOpciones(p: ProductoTienda) {
  if (esAdicional(p)) return 'Tamaño de tu pizza';
  if (seVendePorTamano(p)) return 'Tamaño';
  return p.variantes.every((v) => v.nombre.startsWith(PREFIJO_SABOR))
    ? 'Sabor'
    : 'Elige una opción';
}

/**
 * Variante elegida al abrir. Personal es casi la mitad de las pizzas vendidas,
 * así que viene marcada. Un sabor o una bebida no se supone: lo elige la persona.
 */
export function varianteInicial(p: ProductoTienda) {
  const [primera] = variantesOrdenadas(p);
  return primera && (seVendePorTamano(p) || p.variantes.length === 1) ? primera.id : null;
}

export function precioDesde(p: ProductoTienda) {
  const precios = p.variantes.map(precioVigente);
  if (precios.length === 0) return null;
  const minimo = Math.min(...precios);
  return { precio: minimo, varia: precios.some((valor) => valor !== minimo) };
}

export const masVendidosPrimero = <T extends ProductoTienda>(productos: T[]) =>
  [...productos].sort((a, b) => (b.ventas_historicas ?? 0) - (a.ventas_historicas ?? 0));

/** Una tarjeta grande no tiene sentido sin foto: esos destacados van de últimos. */
export const conFotoPrimero = <T extends ProductoTienda>(productos: T[]) =>
  [...productos].sort((a, b) => Number(Boolean(b.imagen_url)) - Number(Boolean(a.imagen_url)));

/** Desde cuánto sale una pizza en cada tamaño, según el catálogo. */
export function precioDesdePorTamano(productos: ProductoTienda[]) {
  const pizzas = productos.filter((p) => seVendePorTamano(p) && !esAdicional(p));
  return TAMANOS.map((tamano) => {
    const precios = pizzas
      .flatMap((p) => p.variantes)
      .filter((v) => v.nombre === tamano.nombre)
      .map(precioVigente);
    return { ...tamano, desde: precios.length > 0 ? Math.min(...precios) : null };
  });
}
