'use client';

import { formatPrecio } from '@/lib/formato';
import { partesMixto } from '@/lib/pago-mixto';

/** Cuánto del total se paga en efectivo; el resto va por transferencia. */
export default function CampoEfectivoMixto({
  total,
  valor,
  onCambio,
}: {
  total: number;
  /** Texto escrito; vacío = la mitad. */
  valor: string;
  onCambio: (v: string) => void;
}) {
  const { efectivo, transferencia, valido } = partesMixto(total, valor);
  return (
    <div className="space-y-2">
      <label className="block text-nota">
        Parte en efectivo
        <input
          inputMode="numeric"
          value={valor}
          onChange={(e) => onCambio(e.target.value.replace(/\D/g, ''))}
          placeholder={String(Math.round(total / 2))}
          className="mt-1 h-12 w-full rounded-control px-3 text-titular tabular-nums bg-superficie ring-1 ring-linea-control ring-inset"
        />
      </label>
      {valido ? (
        <p className="text-apoyo text-tinta-2" aria-live="polite">
          Efectivo <strong className="tabular-nums">{formatPrecio(efectivo)}</strong> + transferencia{' '}
          <strong className="tabular-nums">{formatPrecio(transferencia)}</strong>
        </p>
      ) : (
        <p role="alert" className="text-apoyo text-peligro">
          El efectivo debe ser mayor que 0 y menor que {formatPrecio(total)}.
        </p>
      )}
    </div>
  );
}
