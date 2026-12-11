'use client';

import { useState } from 'react';
import ModalBase from '@/components/ModalBase';
import { formatPrecio } from '@/lib/formato';
import { BILLETES_RAPIDOS, cambio } from '@/lib/pos/pedido';

export type MedioPago = 'efectivo' | 'tarjeta' | 'nequi' | 'daviplata' | 'transferencia';

const MEDIOS: { id: MedioPago; etiqueta: string }[] = [
  { id: 'efectivo', etiqueta: 'Efectivo' },
  { id: 'tarjeta', etiqueta: 'Tarjeta' },
  { id: 'nequi', etiqueta: 'Nequi' },
  { id: 'daviplata', etiqueta: 'Daviplata' },
  { id: 'transferencia', etiqueta: 'Transferencia' },
];

export type PagoConfirmado = {
  medio: MedioPago;
  recibido: number;
  referencia: string;
  aCocina: boolean;
};

export default function ModalCobro({
  aCocinaForzada = false,
  total,
  enviando,
  error,
  onConfirmar,
  onCerrar,
}: {
  aCocinaForzada?: boolean;
  total: number;
  enviando: boolean;
  error: string | null;
  onConfirmar: (p: PagoConfirmado) => void;
  onCerrar: () => void;
}) {
  const [medio, setMedio] = useState<MedioPago>('efectivo');
  const [recibido, setRecibido] = useState('');
  const [referencia, setReferencia] = useState('');
  const [verificado, setVerificado] = useState(false);
  const [aCocina, setACocina] = useState(true);

  const efectivo = medio === 'efectivo';
  const recibidoNum = Number(recibido) || 0;
  const faltaEfectivo = efectivo && recibidoNum < total;
  // Un pago electrónico no se da por bueno hasta que la caja confirma que el
  // dinero llegó (app del banco/datáfono): la captura del cliente no basta.
  const faltaVerificar = !efectivo && (!verificado || (medio !== 'tarjeta' && !referencia.trim()));
  const bloqueado = enviando || faltaEfectivo || faltaVerificar;
  const vuelto = efectivo ? cambio(recibidoNum, total) : 0;

  return (
    <ModalBase
      titulo="Cobrar pedido"
      ancho="sm"
      cerrarConFondo={false}
      bloqueado={enviando}
      onCerrar={onCerrar}
      pie={
        <button
          type="button"
          disabled={bloqueado}
          onClick={() => onConfirmar({ medio, recibido: efectivo ? recibidoNum : total, referencia: referencia.trim(), aCocina: aCocina || aCocinaForzada })}
          className="min-h-14 w-full rounded-xl bg-[color:var(--pos-primario)] text-base font-bold text-white hover:bg-[color:var(--pos-primario-hover)] disabled:bg-[color:var(--pos-desactivado)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--pos-primario)]"
        >
          {enviando ? 'Registrando…' : `Confirmar pago de ${formatPrecio(total)}`}
        </button>
      }
    >
      <div className="space-y-4">
        <div className="rounded-xl bg-[color:var(--pos-suave)] p-4 text-center">
          <p className="text-xs font-semibold text-[color:var(--pos-secundario)]">Valor pendiente</p>
          <p className="text-4xl font-bold tabular-nums text-[color:var(--pos-marca)]">{formatPrecio(total)}</p>
        </div>

        <fieldset>
          <legend className="mb-1 text-sm font-semibold">Medio de pago</legend>
          <div className="grid grid-cols-3 gap-2">
            {MEDIOS.map((m) => (
              <button
                key={m.id}
                type="button"
                aria-pressed={medio === m.id}
                onClick={() => { setMedio(m.id); setVerificado(false); }}
                className={`min-h-12 rounded-lg border text-sm font-semibold ${medio === m.id ? 'border-[color:var(--pos-primario)] bg-[color:var(--pos-suave)] text-[color:var(--pos-marca)]' : 'border-[color:var(--pos-borde)] hover:bg-[color:var(--pos-fondo)]'}`}
              >
                {m.etiqueta}
              </button>
            ))}
          </div>
        </fieldset>

        {efectivo ? (
          <div className="space-y-2">
            <label className="block text-sm font-semibold">
              Dinero recibido
              <input
                inputMode="numeric"
                autoFocus
                value={recibido}
                onChange={(e) => setRecibido(e.target.value.replace(/\D/g, ''))}
                className="mt-1 h-12 w-full rounded-lg border border-[color:var(--pos-borde)] px-3 text-lg font-bold tabular-nums outline-none focus:border-[color:var(--pos-primario)]"
                placeholder="0"
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setRecibido(String(total))} className="min-h-11 rounded-lg border border-[color:var(--pos-primario)] px-3 text-sm font-semibold text-[color:var(--pos-primario)] hover:bg-[color:var(--pos-suave)]">Exacto</button>
              {BILLETES_RAPIDOS.map((b) => (
                <button key={b} type="button" onClick={() => setRecibido(String(b))} className="min-h-11 rounded-lg border border-[color:var(--pos-borde)] px-3 text-sm font-semibold hover:bg-[color:var(--pos-fondo)]">{formatPrecio(b)}</button>
              ))}
            </div>
            <p className="text-lg font-bold" aria-live="polite">
              {faltaEfectivo && recibidoNum > 0 ? <span className="text-[color:var(--pos-error)]">Faltan {formatPrecio(total - recibidoNum)}</span> : <>Cambio: <span className="tabular-nums text-success-700">{formatPrecio(vuelto)}</span></>}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {medio !== 'tarjeta' && (
              <label className="block text-sm font-semibold">
                Referencia del pago
                <input value={referencia} onChange={(e) => setReferencia(e.target.value)} maxLength={40} className="mt-1 h-11 w-full rounded-lg border border-[color:var(--pos-borde)] px-3 text-sm font-normal outline-none focus:border-[color:var(--pos-primario)]" placeholder="Número de aprobación o referencia" />
              </label>
            )}
            <label className="flex min-h-11 items-center gap-2 rounded-lg border border-[color:var(--pos-borde)] px-3 text-sm">
              <input type="checkbox" className="h-5 w-5 accent-[var(--pos-primario)]" checked={verificado} onChange={(e) => setVerificado(e.target.checked)} />
              Verifiqué que el pago ya está en {medio === 'tarjeta' ? 'el datáfono' : 'la cuenta (no basta la captura del cliente)'}
            </label>
          </div>
        )}

        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" className="h-5 w-5 accent-[var(--pos-primario)]" checked={aCocina || aCocinaForzada} disabled={aCocinaForzada} onChange={(e) => setACocina(e.target.checked)} />
          Enviar a cocina al registrar el pago
        </label>
        {aCocinaForzada && <p className="text-xs text-[color:var(--pos-secundario)]">Por ahora la comanda sale al registrar el pago: la caja cuenta la venta al enviarla.</p>}

        {error && <p role="alert" className="rounded-lg bg-[color:var(--pos-error-suave)] p-3 text-sm text-[color:var(--pos-error)]">{error}</p>}
      </div>
    </ModalBase>
  );
}
