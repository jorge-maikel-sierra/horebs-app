'use client';

import { useState } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';
import { formatCantidad } from '@/lib/formato';
import ModalBase from '@/components/ModalBase';
import type { Insumo } from './tipos';

type TipoAjuste = 'ajuste' | 'merma';

const CAMPO =
  'h-11 w-full rounded-control bg-superficie px-3 text-base ring-1 ring-linea-control ring-inset sm:text-apoyo';
const ETIQUETA = 'mb-1 block text-nota font-semibold text-tinta-2';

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
          <p aria-live="polite" className="min-w-0 text-apoyo text-tinta-2">
            {quedara !== null && (
              <>
                Quedará en{' '}
                <strong
                  className={`tabular-nums ${quedara < 0 ? 'text-peligro' : 'text-tinta'}`}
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
              className="presionable min-h-11 rounded-control px-4 text-apoyo font-semibold bg-relleno"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={guardando}
              onClick={guardar}
              className="presionable min-h-11 rounded-control bg-accion px-4 text-apoyo font-semibold text-sobre-accion disabled:opacity-50"
            >
              {guardando ? 'Guardando…' : 'Registrar'}
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-3">
        <div role="group" aria-label="Tipo de movimiento" className="grid grid-cols-2 gap-1 rounded-full bg-relleno p-1">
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
              className={`presionable min-h-10 rounded-full px-3 text-apoyo ${
                tipo === valorTipo
                  ? 'bg-pastilla font-semibold shadow-(--sombra-pastilla)'
                  : 'text-tinta-2'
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
          <p role="alert" className="text-nota text-peligro">
            {error}
          </p>
        )}
      </div>
    </ModalBase>
  );
}
