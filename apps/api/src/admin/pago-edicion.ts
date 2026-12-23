import {
  dividirPago,
  METODO_MIXTO,
  type PagoDividido,
} from '../common/metodos-pago';
import type { EditarPedidoInput } from './pedidos-admin.tipos';

export interface PagoActual {
  metodo_pago: string;
  total: number;
  pago_efectivo?: number | null;
}

/** El efectivo anterior sirve mientras siga siendo menor que el total. */
function efectivoConservable(
  actual: PagoActual,
  total: number,
): number | undefined {
  const previo = actual.pago_efectivo ?? undefined;
  return previo !== undefined && previo < total ? previo : undefined;
}

/**
 * Columnas de pago que cambian al editar un pedido. Cambiar a mixto parte el
 * total; salir de mixto borra la división; y si cambia el total de un pedido
 * que ya era mixto, se mantiene el efectivo mientras siga siendo menor al
 * total y, si no, se parte por la mitad.
 */
export function pagoAlEditar(
  cambios: EditarPedidoInput,
  actual: PagoActual,
  totalNuevo: number | undefined,
): Partial<PagoDividido> {
  const total = totalNuevo ?? actual.total;
  const metodo = cambios.metodo_pago ?? actual.metodo_pago;
  const cambiaElMetodo = cambios.metodo_pago !== undefined;
  const cambiaElTotal = total !== actual.total;
  const mixtoQueCambiaDeTotal = metodo === METODO_MIXTO && cambiaElTotal;
  if (!cambiaElMetodo && !mixtoQueCambiaDeTotal) return {};
  return dividirPago(
    metodo,
    total,
    cambios.pago_efectivo ?? efectivoConservable(actual, total),
  );
}
