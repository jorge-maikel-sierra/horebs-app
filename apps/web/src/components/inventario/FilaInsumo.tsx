'use client';

import { useState } from 'react';
import { formatCantidad, formatFecha } from '@/lib/formato';
import { nivelInsumo } from '@/lib/inventario-nivel';
import NivelInsumo from './NivelInsumo';
import type { Insumo } from './tipos';

const TEXTO_NIVEL = {
  negativo: 'Stock negativo',
  bajo: 'Por reponer',
  ok: '',
} as const;

const COLOR_STOCK = {
  negativo: 'text-peligro',
  bajo: 'text-aviso',
  ok: 'text-tinta',
} as const;

function costoTexto(i: Insumo): string {
  const unidad = i.unidad_medida === 'unidad' ? 'u' : i.unidad_medida;
  return `$ ${i.costo_unitario_g.toLocaleString('es-CO', { maximumFractionDigits: 2 })}/${unidad}`;
}

export default function FilaInsumo({
  insumo,
  onAjustar,
  onGuardarMinimo,
}: {
  insumo: Insumo;
  onAjustar: () => void;
  onGuardarMinimo: (valor: number) => void;
}) {
  const [editando, setEditando] = useState(false);
  const [borrador, setBorrador] = useState('');
  const nivel = nivelInsumo(insumo.stock_actual_g, insumo.stock_minimo_g);

  function terminarEdicion() {
    const valor = Number(borrador);
    setEditando(false);
    if (borrador !== '' && Number.isFinite(valor) && valor >= 0 && valor !== insumo.stock_minimo_g) {
      onGuardarMinimo(valor);
    }
  }

  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3 sm:grid-cols-[minmax(0,1.2fr)_minmax(9rem,1fr)_7.5rem_auto] lg:grid-cols-[minmax(0,1.2fr)_minmax(9rem,1fr)_7.5rem_minmax(0,0.9fr)_auto]">
      <div className="min-w-0 sm:order-1">
        <p className="truncate font-semibold text-tinta">{insumo.nombre}</p>
        <p className="truncate text-nota text-tinta-2">
          {insumo.categoria}
          {insumo.proveedor_principal ? ` · ${insumo.proveedor_principal}` : ''}
        </p>
      </div>

      <button
        type="button"
        onClick={onAjustar}
        aria-label={`Ajustar ${insumo.nombre}`}
        className="presionable min-h-11 rounded-control px-4 text-apoyo font-semibold text-tinta bg-relleno sm:order-5"
      >
        Ajustar
      </button>

      <div className="min-w-0 sm:order-2">
        <NivelInsumo stock={insumo.stock_actual_g} minimo={insumo.stock_minimo_g} />
        <div className="mt-1.5 text-nota text-tinta-2">
          {editando ? (
            <label className="flex items-center gap-1.5">
              Mínimo
              <input
                type="number"
                min={0}
                inputMode="decimal"
                autoFocus
                value={borrador}
                onChange={(e) => setBorrador(e.target.value)}
                onBlur={terminarEdicion}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.currentTarget.blur();
                  if (e.key === 'Escape') setEditando(false);
                }}
                className="h-11 w-28 rounded-control px-3 text-base sm:text-apoyo bg-superficie ring-1 ring-linea-control ring-inset"
              />
            </label>
          ) : (
            <button
              type="button"
              onClick={() => {
                setBorrador(String(insumo.stock_minimo_g));
                setEditando(true);
              }}
              className="-mx-1 -my-2.5 rounded-foto px-1 py-3"
              aria-label={`Cambiar el mínimo de ${insumo.nombre}`}
            >
              Mínimo{' '}
              <span className="tabular-nums underline decoration-dotted underline-offset-2">
                {formatCantidad(insumo.stock_minimo_g, insumo.unidad_medida)}
              </span>
            </button>
          )}
        </div>
      </div>

      <div className="text-right sm:order-3 sm:text-left">
        <p className={`text-titular tabular-nums ${COLOR_STOCK[nivel]}`}>
          {formatCantidad(insumo.stock_actual_g, insumo.unidad_medida)}
        </p>
        <p className={`text-nota font-semibold ${COLOR_STOCK[nivel]}`}>{TEXTO_NIVEL[nivel]}</p>
      </div>

      <p className="hidden text-nota text-tinta-2 lg:order-4 lg:block">
        <span className="tabular-nums">{costoTexto(insumo)}</span>
        <br />
        {insumo.fecha_ultima_compra
          ? `Última compra ${formatFecha(insumo.fecha_ultima_compra)}`
          : 'Sin compras'}
      </p>
    </li>
  );
}
