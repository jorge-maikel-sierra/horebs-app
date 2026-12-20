export interface ResumenVentasDto {
  total_efectivo: number;
  total_transferencia: number;
  total_tarjeta: number;
  total_ventas: number;
  cantidad_ventas: number;
  /** Parte de lo anterior que llegó por el bot (WhatsApp, Messenger…) o la web. */
  total_otros_canales: number;
  cantidad_otros_canales: number;
  /** Domicilios cobrados en efectivo: el domiciliario se queda con su pago de ahí. */
  domicilios_efectivo: number;
  /** Plata que se llevó el domiciliario del efectivo del turno (no está en el cajón). */
  pago_domiciliarios: number;
}

export interface PedidoDelTurno {
  canal: string;
  modalidad?: string | null;
  metodo_pago: string | null;
  total: number | string;
  /** Costo de domicilio cobrado al cliente (numeric: llega como texto). */
  costo_domicilio?: number | string | null;
  /** `pendiente` en el POS = salió a cocina sin cobrar. */
  pago_estado?: string | null;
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

/** Una venta del POS enviada a cocina sin cobrar: la plata todavía no entró. */
function esPorCobrarDelPos(pedido: PedidoDelTurno): boolean {
  return pedido.canal === 'pos' && pedido.pago_estado === 'pendiente';
}

/**
 * El domiciliario se queda con el domicilio que cobró: el pago configurado
 * es el piso y una zona lejana (más de $5.000) se le deja completa.
 */
export function pagoDelDomicilio(
  pedido: PedidoDelTurno,
  pagoMinimo: number,
): number {
  if (pagoMinimo === 0) return 0; // 0 apaga el descuento
  const costo = Number(pedido.costo_domicilio ?? 0);
  return Number.isFinite(costo) && costo > pagoMinimo ? costo : pagoMinimo;
}

/** Suma los pedidos del turno por método de pago. */
export function sumarVentas(
  pedidos: PedidoDelTurno[],
  pagoPorDomicilio = 0,
): ResumenVentasDto {
  const cobrados = pedidos.filter((p) => !esPorCobrarDelPos(p));
  const resumen: ResumenVentasDto = {
    total_efectivo: 0,
    total_transferencia: 0,
    total_tarjeta: 0,
    total_ventas: 0,
    cantidad_ventas: cobrados.length,
    total_otros_canales: 0,
    cantidad_otros_canales: 0,
    domicilios_efectivo: 0,
    pago_domiciliarios: 0,
  };
  for (const pedido of cobrados) {
    // Supabase devuelve `numeric` como texto.
    const total = Number(pedido.total);
    resumen.total_ventas += total;
    if (pedido.metodo_pago === 'efectivo') resumen.total_efectivo += total;
    else if (pedido.metodo_pago === 'transferencia')
      resumen.total_transferencia += total;
    else if (pedido.metodo_pago === 'tarjeta') resumen.total_tarjeta += total;
    if (pedido.metodo_pago === 'efectivo' && pedido.modalidad === 'domicilio') {
      resumen.domicilios_efectivo += 1;
      resumen.pago_domiciliarios += pagoDelDomicilio(pedido, pagoPorDomicilio);
    }
    if (pedido.canal !== 'pos') {
      resumen.total_otros_canales += total;
      resumen.cantidad_otros_canales += 1;
    }
  }
  return resumen;
}

/** Efectivo que debe haber en el cajón: base + efectivo cobrado − lo que se llevó el domiciliario. */
export function cajaEsperada(
  montoInicial: number,
  resumen: ResumenVentasDto,
): number {
  return montoInicial + resumen.total_efectivo - resumen.pago_domiciliarios;
}
