import { BadRequestException } from '@nestjs/common';
import type { SupabaseClient } from '@supabase/supabase-js';
import { productoIncluyeDomicilio } from '../common/costos';
import { errorDeBase } from '../common/error-de-base';

export interface ItemInput {
  variante_id: string;
  cantidad: number;
  /** Pizza mitad y mitad: la variante de la otra mitad (no cambia el precio). */
  variante_mitad_id?: string | null;
}

export interface ItemCalculado {
  variante_id: string;
  variante_mitad_id?: string | null;
  cantidad: number;
  precio_unitario: number;
  subtotal: number;
  producto_nombre: string;
  variante_nombre: string;
  /** El precio del producto ya incluye el domicilio (ej. Combo Personal). */
  domicilio_incluido?: boolean;
}

export interface VarianteActiva {
  id: string;
  nombre: string;
  precio: number;
  precio_oferta: number | null;
  productos: { nombre: string; slug?: string | null } | null;
}

/**
 * Trae y valida las variantes activas por id — el único paso que
 * `calcularItems` (carrito público) y `calcularItemsVenta` (POS,
 * `admin/calcular-items-venta.ts`) comparten de verdad. El resto de cada uno diverge
 * a propósito: el POS admite precio manual e items sin `variante_id`
 * (personalizados), algo que el checkout público nunca debe aceptar.
 */
export async function obtenerVariantesActivas(
  client: SupabaseClient,
  varianteIds: string[],
): Promise<Map<string, VarianteActiva>> {
  if (varianteIds.length === 0) return new Map();
  const { data, error } = await client
    .from('variantes_producto')
    .select('id, nombre, precio, precio_oferta, productos(nombre, slug)')
    .in('id', varianteIds)
    .eq('activo', true);

  if (error) throw errorDeBase(error);
  if (!data || data.length !== new Set(varianteIds).size) {
    throw new BadRequestException(
      'Uno o más productos ya no están disponibles.',
    );
  }
  return new Map(data.map((v) => [v.id, v as unknown as VarianteActiva]));
}

/**
 * Recalcula precios desde la base (nunca confía en precios enviados por
 * el cliente). Checkout web — para el POS ver `calcularItemsVenta` en
 * `admin/calcular-items-venta.ts`.
 */
export async function calcularItems(
  client: SupabaseClient,
  items: ItemInput[],
): Promise<{ itemsCalculados: ItemCalculado[]; total: number }> {
  if (!Array.isArray(items) || items.length === 0) {
    throw new BadRequestException('El carrito está vacío.');
  }
  for (const item of items) {
    if (
      !item.variante_id ||
      !Number.isInteger(item.cantidad) ||
      item.cantidad <= 0
    ) {
      throw new BadRequestException('Item de pedido inválido.');
    }
  }

  const varianteById = await obtenerVariantesActivas(client, [
    ...items.map((i) => i.variante_id),
    ...items.flatMap((i) => (i.variante_mitad_id ? [i.variante_mitad_id] : [])),
  ]);

  const itemsCalculados: ItemCalculado[] = items.map((item) => {
    const variante = varianteById.get(item.variante_id);
    if (!variante) {
      throw new BadRequestException('Uno de los productos no existe.');
    }
    if (item.variante_mitad_id && !varianteById.has(item.variante_mitad_id)) {
      throw new BadRequestException('Uno de los productos no existe.');
    }
    const precioUnitario = variante.precio_oferta ?? variante.precio;
    return {
      variante_id: item.variante_id,
      ...(item.variante_mitad_id
        ? { variante_mitad_id: item.variante_mitad_id }
        : {}),
      cantidad: item.cantidad,
      precio_unitario: precioUnitario,
      subtotal: precioUnitario * item.cantidad,
      producto_nombre: variante.productos?.nombre ?? '',
      variante_nombre: variante.nombre,
      domicilio_incluido: productoIncluyeDomicilio(variante.productos?.slug),
    };
  });

  const total = itemsCalculados.reduce((acc, i) => acc + i.subtotal, 0);
  return { itemsCalculados, total };
}
