// Pago mixto: una parte en efectivo y el resto por transferencia. Puro, para
// probarlo sin React. Mismo reparto que el API (`dividirPago`).

export function mitadDe(total: number): number {
  return Math.round(total / 2);
}

/** El efectivo escrito por la caja ("" = la mitad) y lo que queda por transferencia. */
export function partesMixto(
  total: number,
  efectivoTexto: string,
): { efectivo: number; transferencia: number; valido: boolean } {
  const escrito = efectivoTexto.trim() === '' ? mitadDe(total) : Number(efectivoTexto);
  const efectivo = Number.isFinite(escrito) ? escrito : 0;
  return {
    efectivo,
    transferencia: total - efectivo,
    valido: efectivo > 0 && efectivo < total,
  };
}
