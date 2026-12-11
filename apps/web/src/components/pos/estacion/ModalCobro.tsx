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
  total,
  enviando,
  error,
  onConfirmar,
  onCerrar,
}: {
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
          onClick={() => onConfirmar({ medio, recibido: efectivo ? recibidoNum : total, referencia: referencia.trim(), aCocina })}
          className="min-h-14 w-full rounded-xl bg-[#285B42] text-base font-bold text-white hover:bg-[#163A2A] disabled:bg-[#9DB8A9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#285B42]"
        >
          {enviando ? 'Registrando…' : `Confirmar pago de ${formatPrecio(total)}`}
        </button>
      }
    >
      <div className="space-y-4">
        <div className="rounded-xl bg-[#E8F1EB] p-4 text-center">
          <p className="text-xs font-semibold text-[#68766F]">Valor pendiente</p>
          <p className="text-4xl font-bold tabular-nums text-[#163A2A]">{formatPrecio(total)}</p>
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
                className={`min-h-12 rounded-lg border text-sm font-semibold ${medio === m.id ? 'border-[#285B42] bg-[#E8F1EB] text-[#163A2A]' : 'border-[#DCE4DF] hover:bg-[#F4F6F5]'}`}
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
                className="mt-1 h-12 w-full rounded-lg border border-[#DCE4DF] px-3 text-lg font-bold tabular-nums outline-none focus:border-[#285B42]"
                placeholder="0"
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setRecibido(String(total))} className="min-h-11 rounded-lg border border-[#285B42] px-3 text-sm font-semibold text-[#285B42] hover:bg-[#E8F1EB]">Exacto</button>
              {BILLETES_RAPIDOS.map((b) => (
                <button key={b} type="button" onClick={() => setRecibido(String(b))} className="min-h-11 rounded-lg border border-[#DCE4DF] px-3 text-sm font-semibold hover:bg-[#F4F6F5]">{formatPrecio(b)}</button>
              ))}
            </div>
            <p className="text-lg font-bold" aria-live="polite">
              {faltaEfectivo && recibidoNum > 0 ? <span className="text-[#B53E36]">Faltan {formatPrecio(total - recibidoNum)}</span> : <>Cambio: <span className="tabular-nums text-[#285B42]">{formatPrecio(vuelto)}</span></>}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {medio !== 'tarjeta' && (
              <label className="block text-sm font-semibold">
                Referencia del pago
                <input value={referencia} onChange={(e) => setReferencia(e.target.value)} maxLength={40} className="mt-1 h-11 w-full rounded-lg border border-[#DCE4DF] px-3 text-sm font-normal outline-none focus:border-[#285B42]" placeholder="Número de aprobación o referencia" />
              </label>
            )}
            <label className="flex min-h-11 items-center gap-2 rounded-lg border border-[#DCE4DF] px-3 text-sm">
              <input type="checkbox" className="h-5 w-5 accent-[#285B42]" checked={verificado} onChange={(e) => setVerificado(e.target.checked)} />
              Verifiqué que el pago ya está en {medio === 'tarjeta' ? 'el datáfono' : 'la cuenta (no basta la captura del cliente)'}
            </label>
          </div>
        )}

        <label className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" className="h-5 w-5 accent-[#285B42]" checked={aCocina} onChange={(e) => setACocina(e.target.checked)} />
          Enviar a cocina al registrar el pago
        </label>

        {error && <p role="alert" className="rounded-lg bg-[#FBEDEC] p-3 text-sm text-[#B53E36]">{error}</p>}
      </div>
    </ModalBase>
  );
}
