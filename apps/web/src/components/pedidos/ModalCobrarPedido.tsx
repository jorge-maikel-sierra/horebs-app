'use client';

import { useState } from 'react';
import ModalBase from '@/components/ModalBase';
import { BOTON_PRINCIPAL } from '@/components/formulario/estilos';
import { formatPrecio } from '@/lib/formato';

// El API solo conoce efectivo, transferencia y tarjeta: Nequi y Daviplata son transferencias.
const MEDIOS = [
  { id: 'efectivo', etiqueta: 'Efectivo' },
  { id: 'transferencia', etiqueta: 'Transferencia, Nequi o Daviplata' },
  { id: 'tarjeta', etiqueta: 'Tarjeta' },
] as const;

/** Cobra una venta del POS que salió a cocina sin pagar. */
export default function ModalCobrarPedido({
  total,
  cobrando,
  error,
  onConfirmar,
  onCerrar,
}: {
  total: number;
  cobrando: boolean;
  error: string | null;
  onConfirmar: (metodo: string) => void;
  onCerrar: () => void;
}) {
  const [metodo, setMetodo] = useState<string>('efectivo');
  const [verificado, setVerificado] = useState(false);
  const exigeVerificar = metodo !== 'efectivo';
  const bloqueado = cobrando || (exigeVerificar && !verificado);

  return (
    <ModalBase
      titulo="Cobrar pedido"
      subtitulo={formatPrecio(total)}
      ancho="sm"
      cerrarConFondo={false}
      bloqueado={cobrando}
      onCerrar={onCerrar}
      pie={
        <button
          type="button"
          disabled={bloqueado}
          onClick={() => onConfirmar(metodo)}
          className={`${BOTON_PRINCIPAL} min-h-14 w-full`}
        >
          {cobrando ? 'Registrando…' : `Cobrar ${formatPrecio(total)}`}
        </button>
      }
    >
      <fieldset className="space-y-2">
        <legend className="mb-1.5 text-nota">Medio de pago</legend>
        {MEDIOS.map((m) => (
          <label key={m.id} className="flex min-h-12 cursor-pointer items-center gap-3 rounded-control bg-relleno px-3 text-apoyo">
            <input type="radio" name="medio-cobro" className="h-5 w-5 accent-accion" checked={metodo === m.id} onChange={() => { setMetodo(m.id); setVerificado(false); }} />
            {m.etiqueta}
          </label>
        ))}
      </fieldset>
      {exigeVerificar && (
        <label className="mt-3 flex min-h-12 cursor-pointer items-center gap-3 rounded-control bg-relleno px-3 text-apoyo">
          <input type="checkbox" className="h-5 w-5 accent-accion" checked={verificado} onChange={(e) => setVerificado(e.target.checked)} />
          Verifiqué que el pago ya está en {metodo === 'tarjeta' ? 'el datáfono' : 'la cuenta'}
        </label>
      )}
      {error && <p role="alert" className="mt-3 rounded-control bg-peligro-suave p-3 text-apoyo text-peligro">{error}</p>}
    </ModalBase>
  );
}
