import { mitadDe } from '../common/metodos-pago';

export interface ResumenVentasDto {
  total_efectivo: number;
  total_transferencia: number;
  total_tarjeta: number;
  total_ventas: number;
  cantidad_ventas: number;
  /** Parte de lo anterior que llegó por el bot (WhatsApp, Messenger…) o la web. */
  total_otros_canales: number;
  cantidad_otros_canales: number;
  /** Domicilios del turno: la caja le paga en efectivo al domiciliario, sin importar cómo pagó el cliente. */
  domicilios_pagados: number;
  /** Efectivo que la caja le entregó a los domiciliarios (ya no está en el cajón). */
  pago_domiciliarios: number;
  /** Parte del pago a domiciliarios de pedidos que el cliente pagó en efectivo. */
  pago_domiciliarios_efectivo: number;
  /** Parte de pedidos que el cliente pagó por transferencia (o tarjeta): igual sale del cajón. */
  pago_domiciliarios_transferencia: number;
}

export interface PedidoDelTurno {
  canal: string;
  modalidad?: string | null;
  metodo_pago: string | null;
  total: number | string;
  /** Solo en pagos mixtos (numeric: llegan como texto). */
  pago_efectivo?: number | string | null;
  pago_transferencia?: number | string | null;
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

/** Lo que un pago mixto aporta a cada caja; sin las partes guardadas, mitad y mitad. */
export function partesDelMixto(
  pedido: Pick<PedidoDelTurno, 'pago_efectivo'>,
  total: number,
): { efectivo: number; transferencia: number } {
  const efectivo =
    pedido.pago_efectivo == null
      ? mitadDe(total)
      : Number(pedido.pago_efectivo);
  return { efectivo, transferencia: total - efectivo };
}

/** Un pago mixto lleva efectivo: su domicilio cuenta del lado del efectivo. */
function pagoEnEfectivo(pedido: Pick<PedidoDelTurno, 'metodo_pago'>): boolean {
  return pedido.metodo_pago === 'efectivo' || pedido.metodo_pago === 'mixto';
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
    domicilios_pagados: 0,
    pago_domiciliarios: 0,
    pago_domiciliarios_efectivo: 0,
    pago_domiciliarios_transferencia: 0,
  };
  for (const pedido of cobrados) {
    // Supabase devuelve `numeric` como texto.
    const total = Number(pedido.total);
    resumen.total_ventas += total;
    if (pedido.metodo_pago === 'mixto') {
      const { efectivo, transferencia } = partesDelMixto(pedido, total);
      resumen.total_efectivo += efectivo;
      resumen.total_transferencia += transferencia;
    } else if (pedido.metodo_pago === 'efectivo')
      resumen.total_efectivo += total;
    else if (pedido.metodo_pago === 'transferencia')
      resumen.total_transferencia += total;
    else if (pedido.metodo_pago === 'tarjeta') resumen.total_tarjeta += total;
    if (pedido.modalidad === 'domicilio') {
      resumen.domicilios_pagados += 1;
      const pago = pagoDelDomicilio(pedido, pagoPorDomicilio);
      resumen.pago_domiciliarios += pago;
      if (pagoEnEfectivo(pedido)) resumen.pago_domiciliarios_efectivo += pago;
      else resumen.pago_domiciliarios_transferencia += pago;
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
