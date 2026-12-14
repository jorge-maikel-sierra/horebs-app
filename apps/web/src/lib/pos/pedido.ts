// Pedido activo del POS: tipos, cálculo de precios y armado del payload de
// venta. Todo puro para poder probarlo sin React.

import {
  precioVariante,
  varianteDeTamano,
  type Producto,
  type Tamano,
} from './catalogo';

/** Cómo se cobra una pizza de dos sabores. Se elige en la configuración del
 * POS: la política real de Horebs hoy es "mayor" (confirmado 29 oct 2026). */
export type PoliticaMitad = 'mayor' | 'promedio' | 'personalizado';

export type AdicionalElegido = {
  productoId: string;
  nombre: string;
  /** 'toda' o la mitad a la que se aplica (1 o 2). */
  aplicaA: 'toda' | 'mitad1' | 'mitad2';
};

export type Coccion = 'normal' | 'bien_cocida' | 'poco_cocida';

export type LineaPizza = {
  tipo: 'pizza';
  id: string;
  tamano: Tamano;
  sabor1Id: string;
  sabor2Id: string | null;
  adicionales: AdicionalElegido[];
  quitar: string;
  coccion: Coccion;
  observaciones: string;
  /** Solo con política 'personalizado'. */
  precioManual: number | null;
  cantidad: number;
  enviadaACocina: boolean;
};

export type LineaSimple = {
  tipo: 'simple';
  id: string;
  productoId: string;
  varianteId: string;
  nombre: string;
  varianteNombre: string;
  precio: number;
  cantidad: number;
  enviadaACocina: boolean;
};

export type Linea = LineaPizza | LineaSimple;

export const ETIQUETA_COCCION: Record<Coccion, string> = {
  normal: 'Normal',
  bien_cocida: 'Bien cocida',
  poco_cocida: 'Poco cocida',
};

function limpio(nombre: string): string {
  return nombre.replace(/^Pizza (de )?/i, '');
}

export function precioBasePizza(
  l: Pick<LineaPizza, 'tamano' | 'precioManual'>,
  sabor1: Producto,
  sabor2: Producto | null,
  politica: PoliticaMitad,
): number {
  const p1 = precioVariante(varianteDeTamano(sabor1, l.tamano) ?? { precio: 0, precio_oferta: null, id: '', nombre: '' });
  if (!sabor2) return p1;
  const p2 = precioVariante(varianteDeTamano(sabor2, l.tamano) ?? { precio: 0, precio_oferta: null, id: '', nombre: '' });
  if (politica === 'promedio') return Math.round((p1 + p2) / 2);
  if (politica === 'personalizado' && l.precioManual !== null) return l.precioManual;
  return Math.max(p1, p2);
}

/** Los adicionales cuestan según el tamaño, también si van en una sola mitad. */
export function precioAdicionales(
  l: Pick<LineaPizza, 'tamano' | 'adicionales'>,
  catalogo: Producto[],
): number {
  return l.adicionales.reduce((acc, a) => {
    const prod = catalogo.find((p) => p.id === a.productoId);
    const v = prod ? varianteDeTamano(prod, l.tamano) : null;
    return acc + (v ? precioVariante(v) : 0);
  }, 0);
}

export function precioUnitarioLinea(
  l: Linea,
  catalogo: Producto[],
  politica: PoliticaMitad,
): number {
  if (l.tipo === 'simple') return l.precio;
  const s1 = catalogo.find((p) => p.id === l.sabor1Id);
  if (!s1) return 0;
  const s2 = l.sabor2Id ? (catalogo.find((p) => p.id === l.sabor2Id) ?? null) : null;
  return precioBasePizza(l, s1, s2, politica) + precioAdicionales(l, catalogo);
}

export function totalLinea(l: Linea, catalogo: Producto[], politica: PoliticaMitad): number {
  return precioUnitarioLinea(l, catalogo, politica) * l.cantidad;
}

export function nombreLinea(l: Linea, catalogo: Producto[]): string {
  if (l.tipo === 'simple') return l.nombre;
  const s1 = catalogo.find((p) => p.id === l.sabor1Id);
  const s2 = l.sabor2Id ? catalogo.find((p) => p.id === l.sabor2Id) : null;
  if (s1 && s2) return `½ ${limpio(s1.nombre)} / ½ ${limpio(s2.nombre)}`;
  return s1 ? limpio(s1.nombre) : 'Pizza';
}

/** Las modificaciones de una línea como lista legible (carrito y comanda). */
export function modificacionesLinea(l: Linea, catalogo: Producto[]): string[] {
  if (l.tipo === 'simple') return [];
  const mods: string[] = [];
  const s1 = catalogo.find((p) => p.id === l.sabor1Id);
  const s2 = l.sabor2Id ? catalogo.find((p) => p.id === l.sabor2Id) : null;
  for (const a of l.adicionales) {
    const donde =
      a.aplicaA === 'toda'
        ? 'toda la pizza'
        : `½ ${limpio((a.aplicaA === 'mitad1' ? s1 : s2)?.nombre ?? '')}`;
    mods.push(`+ ${a.nombre} (${donde})`);
  }
  if (l.quitar.trim()) mods.push(`Quitar/cambiar: ${l.quitar.trim()}`);
  if (l.coccion !== 'normal') mods.push(`Cocción: ${ETIQUETA_COCCION[l.coccion].toLowerCase()}`);
  if (l.observaciones.trim()) mods.push(`Obs.: ${l.observaciones.trim()}`);
  return mods;
}

export function subtotal(lineas: Linea[], catalogo: Producto[], politica: PoliticaMitad): number {
  return lineas.reduce((acc, l) => acc + totalLinea(l, catalogo, politica), 0);
}

// ---------------------------------------------------------------- Payload

export type ItemVentaApi = {
  variante_id: string;
  /** Pizza mitad y mitad: la otra mitad, para que el inventario descuente media receta de cada sabor. */
  variante_mitad_id?: string;
  cantidad: number;
  precio_unitario: number;
};

const MAX_NOTAS = 1000;

/**
 * Convierte el pedido en líneas del API de ventas. La pizza usa la variante
 * del sabor que fija el precio (el de mayor valor en mitad y mitad) para que
 * el stock y los informes sigan funcionando; cada adicional va como su propia
 * línea del catálogo, con la variante del mismo tamaño.
 * El detalle que el API aún no guarda estructurado (mitades, quitar, cocción)
 * va en `notas`.
 */
export function armarItemsVenta(
  lineas: Linea[],
  catalogo: Producto[],
  politica: PoliticaMitad,
): { items: ItemVentaApi[]; notas: string | undefined } {
  const items: ItemVentaApi[] = [];
  const notas: string[] = [];
  for (const l of lineas) {
    if (l.tipo === 'simple') {
      items.push({ variante_id: l.varianteId, cantidad: l.cantidad, precio_unitario: l.precio });
      continue;
    }
    const s1 = catalogo.find((p) => p.id === l.sabor1Id);
    const s2 = l.sabor2Id ? (catalogo.find((p) => p.id === l.sabor2Id) ?? null) : null;
    if (!s1) throw new Error('Sabor no encontrado en el catálogo.');
    const v1 = varianteDeTamano(s1, l.tamano);
    const v2 = s2 ? varianteDeTamano(s2, l.tamano) : null;
    const principal = v2 && precioVariante(v2) > precioVariante(v1 ?? v2) ? v2 : v1;
    if (!principal) throw new Error(`${s1.nombre} no tiene tamaño ${l.tamano}.`);
    const otra = v2 && principal.id === v2.id ? v1 : v2;
    items.push({
      variante_id: principal.id,
      ...(otra ? { variante_mitad_id: otra.id } : {}),
      cantidad: l.cantidad,
      precio_unitario: precioBasePizza(l, s1, s2, politica),
    });
    for (const a of l.adicionales) {
      const prod = catalogo.find((p) => p.id === a.productoId);
      const v = prod ? varianteDeTamano(prod, l.tamano) : null;
      if (!v) throw new Error(`${a.nombre} no existe en tamaño ${l.tamano}.`);
      items.push({ variante_id: v.id, cantidad: l.cantidad, precio_unitario: precioVariante(v) });
    }
    const detalle = [`${l.cantidad}× ${nombreLinea(l, catalogo)} ${l.tamano}`, ...modificacionesLinea(l, catalogo)];
    if (detalle.length > 1 || s2) notas.push(detalle.join(' · '));
  }
  const texto = notas.join('\n');
  return { items, notas: texto ? texto.slice(0, MAX_NOTAS) : undefined };
}

// ---------------------------------------------------------------- Pagos

export const BILLETES_RAPIDOS = [10000, 20000, 50000, 100000] as const;

export function cambio(recibido: number, total: number): number {
  return Math.max(0, recibido - total);
}

/** "5" → "Mesa 5": así se llaman las mesas del plano del salón (`/admin/mesas`). */
export function nombreDeMesa(escrito: string): string {
  const t = escrito.trim();
  return /^\d+$/.test(t) ? `Mesa ${t}` : t;
}
