export interface ResumenVentasDto {
  total_efectivo: number;
  total_transferencia: number;
  total_tarjeta: number;
  total_ventas: number;
  cantidad_ventas: number;
  /** Parte de lo anterior que llegó por el bot (WhatsApp, Messenger…) o la web. */
  total_otros_canales: number;
  cantidad_otros_canales: number;
}

export interface PedidoDelTurno {
  canal: string;
  metodo_pago: string | null;
  total: number | string;
}

/**
 * Un pedido "pendiente" todavía no se aceptó (y la web deja ahí los que
 * nadie confirmó), y uno "cancelado" no se cobró: ninguno es venta del turno.
 */
export const ESTADOS_FUERA_DEL_TURNO = ['pendiente', 'cancelado'];

/**
 * Filtro de PostgREST para los pedidos que caen dentro del turno. Una
 * reserva del bot (tomada antes de abrir caja, con `programado_para`) se
 * cuenta por la hora en que se entrega, que es cuando entra la plata.
 */
export function filtroRangoTurno(desde: string, hasta: string | null): string {
  // PostgREST pide comillas para los valores con `:` dentro de `or()`.
  const tope = (columna: string): string =>
    hasta ? `,${columna}.lte."${hasta}"` : '';
  return [
    `and(programado_para.is.null,created_at.gte."${desde}"${tope('created_at')})`,
    `and(programado_para.gte."${desde}"${tope('programado_para')})`,
  ].join(',');
}

/** Suma los pedidos del turno por método de pago. */
export function sumarVentas(pedidos: PedidoDelTurno[]): ResumenVentasDto {
  const resumen: ResumenVentasDto = {
    total_efectivo: 0,
    total_transferencia: 0,
    total_tarjeta: 0,
    total_ventas: 0,
    cantidad_ventas: pedidos.length,
    total_otros_canales: 0,
    cantidad_otros_canales: 0,
  };
  for (const pedido of pedidos) {
    // Supabase devuelve `numeric` como texto.
    const total = Number(pedido.total);
    resumen.total_ventas += total;
    if (pedido.metodo_pago === 'efectivo') resumen.total_efectivo += total;
    else if (pedido.metodo_pago === 'transferencia')
      resumen.total_transferencia += total;
    else if (pedido.metodo_pago === 'tarjeta') resumen.total_tarjeta += total;
    if (pedido.canal !== 'pos') {
      resumen.total_otros_canales += total;
      resumen.cantidad_otros_canales += 1;
    }
  }
  return resumen;
}
