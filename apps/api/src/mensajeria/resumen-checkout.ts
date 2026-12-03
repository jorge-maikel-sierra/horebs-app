import type { ItemCarritoResuelto } from '../catalog/catalog.service';
import { COSTO_DOMICILIO_DEFAULT } from '../common/costos';
import type { TipoPromocion } from '../common/promocion';
import { lineasDeCarrito, textoEntrega } from './checkout-whatsapp';
import type { CheckoutWhatsapp } from './conversaciones.tipos';
import { armarResumenPedido } from './resumen-pedido';

/** El resumen del checkout en curso con precios de la base; sin nombre todavía, sin la línea del cliente. */
export function textoResumen(
  checkout: CheckoutWhatsapp,
  disponibles: ItemCarritoResuelto[],
  promocion: TipoPromocion | undefined,
): string {
  return armarResumenPedido({
    nombreCompleto: [checkout.nombre, checkout.apellido]
      .filter(Boolean)
      .join(' '),
    lineas: lineasDeCarrito(disponibles),
    modalidad: checkout.modalidad ?? 'por elegir',
    direccion: checkout.direccion ?? null,
    costoDomicilio: disponibles.some((i) => i.domicilioIncluido)
      ? 0
      : COSTO_DOMICILIO_DEFAULT,
    entrega: textoEntrega(checkout.entrega),
    nota: checkout.nota,
    promocion,
  }).texto;
}
