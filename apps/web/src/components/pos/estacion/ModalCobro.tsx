'use client';

import { useState } from 'react';
import ModalBase from '@/components/ModalBase';
import { formatPrecio } from '@/lib/formato';
import { BILLETES_RAPIDOS, cambio } from '@/lib/pos/pedido';
import { partesMixto } from '@/lib/pago-mixto';
import CampoEfectivoMixto from '@/components/pedidos/CampoEfectivoMixto';

export type MedioPago = 'efectivo' | 'tarjeta' | 'nequi' | 'daviplata' | 'transferencia' | 'mixto';

const MEDIOS: { id: MedioPago; etiqueta: string }[] = [
  { id: 'efectivo', etiqueta: 'Efectivo' },
  { id: 'tarjeta', etiqueta: 'Tarjeta' },
  { id: 'nequi', etiqueta: 'Nequi' },
  { id: 'daviplata', etiqueta: 'Daviplata' },
  { id: 'transferencia', etiqueta: 'Transferencia' },
  { id: 'mixto', etiqueta: 'Efectivo + transferencia' },
];

export type PagoConfirmado = {
  medio: MedioPago;
  recibido: number;
  /** Solo con `mixto`: la parte que se paga en efectivo (el resto va por transferencia). */
  efectivoMixto?: number;
  referencia: string;
  aCocina: boolean;
  /** Sale a cocina sin cobrar: la caja la cuenta cuando se cobre. */
  porCobrar?: boolean;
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
  const [efectivoMixto, setEfectivoMixto] = useState('');

  const efectivo = medio === 'efectivo';
  const recibidoNum = Number(recibido) || 0;
  const faltaEfectivo = efectivo && recibidoNum < total;
  // Un pago electrónico no se da por bueno hasta que la caja confirma que el
  // dinero llegó (app del banco/datáfono): la captura del cliente no basta.
  const faltaVerificar = !efectivo && (!verificado || (medio !== 'tarjeta' && !referencia.trim()));
  const mixto = medio === 'mixto';
  const bloqueado = enviando || faltaEfectivo || faltaVerificar || (mixto && !partesMixto(total, efectivoMixto).valido);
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
          onClick={() => onConfirmar({ medio, recibido: efectivo ? recibidoNum : total, referencia: referencia.trim(), aCocina: aCocina || aCocinaForzada, efectivoMixto: mixto ? partesMixto(total, efectivoMixto).efectivo : undefined })}
          className="min-h-14 w-full rounded-control bg-accion text-titular text-sobre-accion disabled:opacity-50"
        >
          {enviando ? 'Registrando…' : 'Registrar pago'}
        </button>
      }
    >
      <div className="space-y-4">
        <p className="text-titulo-grande tabular-nums">{formatPrecio(total)}</p>

        <fieldset>
          <legend className="mb-1 text-apoyo font-semibold">Medio de pago</legend>
          <div className="grid grid-cols-3 gap-2">
            {MEDIOS.map((m) => (
              <button
                key={m.id}
                type="button"
                aria-pressed={medio === m.id}
                onClick={() => { setMedio(m.id); setVerificado(false); }}
                className={`min-h-12 rounded-control border text-apoyo font-semibold ${medio === m.id ? 'border-acento-tinta bg-acento-suave text-tinta' : 'border-transparent bg-relleno'}`}
              >
                {m.etiqueta}
              </button>
            ))}
          </div>
        </fieldset>

        {efectivo ? (
          <div className="space-y-2">
            <label className="block text-nota">
              Dinero recibido
              <input
                inputMode="numeric"
                autoFocus
                value={recibido}
                onChange={(e) => setRecibido(e.target.value.replace(/\D/g, ''))}
                className="mt-1 h-12 w-full rounded-control px-3 text-titular tabular-nums bg-superficie ring-1 ring-linea-control ring-inset"
                placeholder="0"
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setRecibido(String(total))} className="min-h-11 rounded-control bg-relleno px-3 text-apoyo font-semibold">Exacto</button>
              {BILLETES_RAPIDOS.map((b) => (
                <button key={b} type="button" onClick={() => setRecibido(String(b))} className="min-h-11 rounded-control px-3 text-apoyo font-semibold hover:bg-relleno bg-relleno">{formatPrecio(b)}</button>
              ))}
            </div>
            <p className="text-titular" aria-live="polite">
              {faltaEfectivo && recibidoNum > 0 ? <span className="text-peligro">Faltan {formatPrecio(total - recibidoNum)}</span> : <>Cambio: <span className="tabular-nums text-exito">{formatPrecio(vuelto)}</span></>}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {mixto && <CampoEfectivoMixto total={total} valor={efectivoMixto} onCambio={setEfectivoMixto} />}
            {medio !== 'tarjeta' && (
              <label className="block text-nota">
                Referencia del pago
                <input value={referencia} onChange={(e) => setReferencia(e.target.value)} maxLength={40} className="mt-1 h-11 w-full rounded-control px-3 text-apoyo font-normal bg-superficie ring-1 ring-linea-control ring-inset" placeholder="Número de aprobación o referencia" />
              </label>
            )}
            <label className="flex min-h-11 items-center gap-2 rounded-control px-3 text-apoyo bg-superficie">
              <input type="checkbox" className="h-5 w-5 accent-accion" checked={verificado} onChange={(e) => setVerificado(e.target.checked)} />
              Verifiqué que {mixto ? 'la parte por transferencia ya está' : 'el pago ya está'} en {medio === 'tarjeta' ? 'el datáfono' : 'la cuenta (no basta la captura del cliente)'}
            </label>
          </div>
        )}

        <label className="flex min-h-11 items-center gap-2 text-apoyo">
          <input type="checkbox" className="h-5 w-5 accent-accion" checked={aCocina || aCocinaForzada} disabled={aCocinaForzada} onChange={(e) => setACocina(e.target.checked)} />
          Enviar a cocina al registrar el pago
        </label>

        {error && <p role="alert" className="rounded-control bg-peligro-suave p-3 text-apoyo text-peligro">{error}</p>}
      </div>
    </ModalBase>
  );
}
