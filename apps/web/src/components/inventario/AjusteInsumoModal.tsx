'use client';

import { useState } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';
import { formatCantidad } from '@/lib/formato';
import ModalBase from '@/components/ModalBase';
import type { Insumo } from './tipos';

type TipoAjuste = 'ajuste' | 'merma';

const CAMPO =
  'h-10 w-full rounded-lg border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] px-3 text-sm';
const ETIQUETA = 'mb-1 block text-xs font-semibold text-[color:var(--pos-secundario)]';

/** La merma siempre resta, igual que en el API. */
function stockResultante(insumo: Insumo, tipo: TipoAjuste, cantidad: number): number {
  return tipo === 'merma'
    ? insumo.stock_actual_g - Math.abs(cantidad)
    : insumo.stock_actual_g + cantidad;
}

export default function AjusteInsumoModal({
  insumo,
  onGuardado,
  onCerrar,
}: {
  insumo: Insumo;
  onGuardado: (insumo: Insumo) => void;
  onCerrar: () => void;
}) {
  const [tipo, setTipo] = useState<TipoAjuste>('ajuste');
  const [cantidad, setCantidad] = useState('');
  const [motivo, setMotivo] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const valor = Number(cantidad);
  const hayCantidad = cantidad !== '' && Number.isFinite(valor) && valor !== 0;
  const quedara = hayCantidad ? stockResultante(insumo, tipo, valor) : null;

  async function guardar() {
    setError(null);
    if (!hayCantidad) {
      setError('Escribe una cantidad distinta de cero.');
      return;
    }
    if (!motivo.trim()) {
      setError('Cuenta por qué cambia el stock.');
      return;
    }
    setGuardando(true);
    try {
      const res = await adminFetch(`/inventario/insumos/${insumo.id}/ajustes`, {
        method: 'POST',
        body: JSON.stringify({ tipo, cantidad_g: valor, motivo: motivo.trim() }),
      });
      if (!res.ok) throw new Error(await leerErrorApi(res, 'No se pudo registrar el ajuste.'));
      onGuardado(await res.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar el ajuste.');
      setGuardando(false);
    }
  }

  return (
    <ModalBase
      titulo={`Ajustar ${insumo.nombre}`}
      subtitulo={`Hay ${formatCantidad(insumo.stock_actual_g, insumo.unidad_medida)}`}
      ancho="sm"
      cerrarConFondo={false}
      bloqueado={guardando}
      onCerrar={onCerrar}
      pie={
        <div className="flex items-center justify-between gap-3">
          <p aria-live="polite" className="min-w-0 text-sm text-[color:var(--pos-secundario)]">
            {quedara !== null && (
              <>
                Quedará en{' '}
                <strong
                  className={`tabular-nums ${quedara < 0 ? 'text-[color:var(--pos-error)]' : 'text-[color:var(--pos-texto)]'}`}
                >
                  {formatCantidad(quedara, insumo.unidad_medida)}
                </strong>
              </>
            )}
          </p>
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={onCerrar}
              disabled={guardando}
              className="btn-press min-h-10 rounded-lg border border-[color:var(--pos-borde)] px-4 text-sm font-semibold"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={guardando}
              onClick={guardar}
              className="btn-press min-h-10 rounded-lg bg-[color:var(--pos-primario)] px-4 text-sm font-semibold text-white hover:bg-[color:var(--pos-primario-hover)] disabled:opacity-50"
            >
              {guardando ? 'Guardando…' : 'Registrar'}
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-3">
        <div role="group" aria-label="Tipo de movimiento" className="grid grid-cols-2 gap-1 rounded-xl bg-[color:var(--pos-skeleton)] p-1">
          {(
            [
              ['ajuste', 'Conteo físico'],
              ['merma', 'Merma o daño'],
            ] as const
          ).map(([valorTipo, etiqueta]) => (
            <button
              key={valorTipo}
              type="button"
              aria-pressed={tipo === valorTipo}
              onClick={() => setTipo(valorTipo)}
              className={`min-h-9 rounded-lg px-3 text-sm font-semibold transition-colors ${
                tipo === valorTipo
                  ? 'bg-[color:var(--pos-superficie)] text-[color:var(--pos-texto)] shadow-sm'
                  : 'text-[color:var(--pos-secundario)]'
              }`}
            >
              {etiqueta}
            </button>
          ))}
        </div>
        <div>
          <label htmlFor="aj-cantidad" className={ETIQUETA}>
            {tipo === 'merma'
              ? `Cuánto se perdió (${insumo.unidad_medida})`
              : `Cuánto sumar o restar (${insumo.unidad_medida})`}
          </label>
          <input
            id="aj-cantidad"
            type="number"
            inputMode="decimal"
            value={cantidad}
            onChange={(e) => setCantidad(e.target.value)}
            placeholder={tipo === 'merma' ? '50' : '-50 o 50'}
            className={CAMPO}
          />
        </div>
        <div>
          <label htmlFor="aj-motivo" className={ETIQUETA}>Motivo</label>
          <input
            id="aj-motivo"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder={
              tipo === 'merma' ? 'Ej: se cayó una bolsa en la cocina' : 'Ej: conteo físico de fin de mes'
            }
            className={CAMPO}
          />
        </div>
        {error && (
          <p role="alert" className="text-xs text-[color:var(--pos-error)]">
            {error}
          </p>
        )}
      </div>
    </ModalBase>
  );
}
