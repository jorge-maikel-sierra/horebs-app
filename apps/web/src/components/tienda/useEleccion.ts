'use client';

import { useState } from 'react';
import { useCart } from '@/lib/cart-context';
import { precioVigente, varianteInicial, type ProductoTienda } from '@/lib/menu-tienda';

/** Qué opción y cuántas unidades lleva la persona, y cómo pasan al carrito. */
export function useEleccion(producto: ProductoTienda) {
  const { addItem } = useCart();
  const [varianteId, setVarianteId] = useState(() => varianteInicial(producto));
  const [cantidad, setCantidad] = useState(1);
  const variante = producto.variantes.find((v) => v.id === varianteId) ?? null;

  function agregar() {
    if (!variante) return;
    addItem(
      {
        varianteId: variante.id,
        productoNombre: producto.nombre,
        varianteNombre: variante.nombre,
        precio: precioVigente(variante),
        imagenUrl: producto.imagen_url ?? undefined,
      },
      cantidad,
    );
  }

  return {
    varianteId,
    setVarianteId,
    cantidad,
    setCantidad,
    /** `null` mientras falte elegir una opción. */
    total: variante && precioVigente(variante) * cantidad,
    agregar,
  };
}
