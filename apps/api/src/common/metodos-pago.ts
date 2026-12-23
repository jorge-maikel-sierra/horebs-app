import { BadRequestException } from '@nestjs/common';

export type MetodoPago = 'efectivo' | 'transferencia' | 'tarjeta' | 'mixto';

export const METODOS_PAGO: MetodoPago[] = [
  'efectivo',
  'transferencia',
  'tarjeta',
  'mixto',
];

/** Pago mixto: una parte en efectivo y el resto por transferencia. */
export const METODO_MIXTO: MetodoPago = 'mixto';

export interface PagoDividido {
  pago_efectivo: number | null;
  pago_transferencia: number | null;
}

const SIN_DIVISION: PagoDividido = {
  pago_efectivo: null,
  pago_transferencia: null,
};
const MITAD = 2;

/** El efectivo de un pago mixto cuando nadie dijo cuánto: la mitad del total. */
export function mitadDe(total: number): number {
  return Math.round(total / MITAD);
}

/**
 * Columnas de `pedidos` para el pago. Solo el mixto las llena: sin monto de
 * efectivo se parte por la mitad (lo que pide el cliente de la web); con
 * monto, el resto va por transferencia. Cada parte debe ser mayor que 0.
 */
export function dividirPago(
  metodo: string,
  total: number,
  pagoEfectivo?: number,
): PagoDividido {
  if (metodo !== METODO_MIXTO) return SIN_DIVISION;
  const efectivo = pagoEfectivo ?? mitadDe(total);
  if (!Number.isFinite(efectivo) || efectivo <= 0 || efectivo >= total) {
    throw new BadRequestException(
      'En el pago mixto, el efectivo debe ser mayor que 0 y menor que el total.',
    );
  }
  return { pago_efectivo: efectivo, pago_transferencia: total - efectivo };
}
