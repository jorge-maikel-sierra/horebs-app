import { BadRequestException } from '@nestjs/common';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  obtenerVariantesActivas,
  type VarianteActiva,
} from '../pedidos/calcular-items';
import type { ItemVentaCalculado, ItemVentaInput } from './pedidos-admin.tipos';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function validarLinea(item: ItemVentaInput): void {
  if (!Number.isInteger(item.cantidad) || item.cantidad <= 0) {
    throw new BadRequestException('Cantidad inválida.');
  }
  if (
    item.variante_mitad_id !== undefined &&
    (typeof item.variante_mitad_id !== 'string' ||
      !UUID.test(item.variante_mitad_id))
  ) {
    throw new BadRequestException('La otra mitad de la pizza es inválida.');
  }
  if (
    item.precio_unitario !== undefined &&
    (typeof item.precio_unitario !== 'number' || item.precio_unitario < 0)
  ) {
    throw new BadRequestException('El precio no puede ser negativo.');
  }
}

const precioVigente = (v: VarianteActiva): number =>
  v.precio_oferta ?? v.precio;

/**
 * Línea del catálogo: el precio manual, si viene, pisa el vigente. Sin él, una
 * pizza mitad y mitad cobra el sabor de mayor valor.
 */
function itemDeCatalogo(
  item: ItemVentaInput,
  variante: VarianteActiva,
  mitad: VarianteActiva | undefined,
): ItemVentaCalculado {
  const precioCatalogo = Math.max(
    precioVigente(variante),
    mitad ? precioVigente(mitad) : 0,
  );
  const precioUnitario = item.precio_unitario ?? precioCatalogo;
  return {
    variante_id: variante.id,
    ...(item.variante_mitad_id
      ? { variante_mitad_id: item.variante_mitad_id }
      : {}),
    nombre_personalizado: null,
    producto_nombre: variante.productos?.nombre ?? '',
    variante_nombre: variante.nombre,
    cantidad: item.cantidad,
    precio_unitario: precioUnitario,
    subtotal: precioUnitario * item.cantidad,
  };
}

/** Producto fuera del catálogo: pide nombre y precio. */
function itemPersonalizado(item: ItemVentaInput): ItemVentaCalculado {
  if (!item.nombre_personalizado?.trim()) {
    throw new BadRequestException(
      'Falta el nombre del producto personalizado.',
    );
  }
  if (item.precio_unitario === undefined) {
    throw new BadRequestException(
      'Falta el precio del producto personalizado.',
    );
  }
  const nombre = item.nombre_personalizado.trim();
  return {
    variante_id: null,
    nombre_personalizado: nombre,
    producto_nombre: nombre,
    variante_nombre: '',
    cantidad: item.cantidad,
    precio_unitario: item.precio_unitario,
    subtotal: item.precio_unitario * item.cantidad,
  };
}

/**
 * Calcula los items de una venta de mostrador. A diferencia de
 * calcularItems (carrito público), acá se admite: (a) un precio
 * manual por item — para bordes, adicionales o ajustes puntuales —
 * y (b) items sin variante_id, con nombre_personalizado libre,
 * para productos que no están en el catálogo.
 */
export async function calcularItemsVenta(
  client: SupabaseClient,
  items: ItemVentaInput[],
): Promise<{ itemsCalculados: ItemVentaCalculado[]; total: number }> {
  if (!Array.isArray(items) || items.length === 0) {
    throw new BadRequestException('El carrito está vacío.');
  }

  items.forEach(validarLinea);
  const varianteIds = items.flatMap((i) => [
    ...(i.variante_id ? [i.variante_id] : []),
    ...(i.variante_id && i.variante_mitad_id ? [i.variante_mitad_id] : []),
  ]);
  const variantePorId = await obtenerVariantesActivas(client, varianteIds);

  const itemsCalculados = items.map((item) => {
    if (!item.variante_id) return itemPersonalizado(item);
    const variante = variantePorId.get(item.variante_id);
    if (!variante) {
      throw new BadRequestException('Uno de los productos no existe.');
    }
    const mitad = item.variante_mitad_id
      ? variantePorId.get(item.variante_mitad_id)
      : undefined;
    if (item.variante_mitad_id && !mitad) {
      throw new BadRequestException('Uno de los productos no existe.');
    }
    return itemDeCatalogo(item, variante, mitad);
  });

  const total = itemsCalculados.reduce((acc, i) => acc + i.subtotal, 0);
  return { itemsCalculados, total };
}
