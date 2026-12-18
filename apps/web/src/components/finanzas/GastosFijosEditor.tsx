'use client';

import { useId, useState, type FormEvent } from 'react';
import {
  BOTON_PRINCIPAL,
  BOTON_SECUNDARIO,
  BOTON_TEXTO,
  CAMPO,
  ETIQUETA,
  TARJETA,
} from '@/components/formulario/estilos';
import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';
import { formatPrecio } from '@/lib/formato';
import type { GastoFijo } from '@/lib/finanzas.tipos';

type Fila = { id: string; nombre: string; monto: string };

const aFilas = (gastos: GastoFijo[]): Fila[] =>
  gastos.map((g) => ({ id: g.id, nombre: g.nombre, monto: String(g.monto_mensual) }));

/** Lista editable de gastos fijos mensuales: arriendo, luz, gas… */
export default function GastosFijosEditor({
  inicial,
  onGuardado,
  onAviso,
}: {
  inicial: GastoFijo[];
  onGuardado: () => void;
  onAviso: (texto: string, error?: boolean) => void;
}) {
  const base = useId();
  const [filas, setFilas] = useState<Fila[]>(() => aFilas(inicial));
  const [guardando, setGuardando] = useState(false);
  const total = filas.reduce((s, f) => s + (Number(f.monto) || 0), 0);

  const cambiar = (i: number, parte: Partial<Fila>) =>
    setFilas((fs) => fs.map((f, j) => (j === i ? { ...f, ...parte } : f)));

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setGuardando(true);
    try {
      const gastos = filas.map((f) => ({
        ...(f.id ? { id: f.id } : {}),
        nombre: f.nombre.trim(),
        monto_mensual: Number(f.monto),
      }));
      const res = await adminFetch('/admin/finanzas/gastos-fijos', {
        method: 'PUT',
        body: JSON.stringify({ gastos }),
      });
      if (!res.ok) throw new Error(await leerErrorApi(res, 'No se pudieron guardar los gastos.'));
      onAviso('Gastos fijos guardados.');
      onGuardado();
    } catch (err) {
      onAviso(err instanceof Error ? err.message : 'No se pudieron guardar los gastos.', true);
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form onSubmit={guardar} className={TARJETA}>
      <h2 className="text-titular text-tinta">Gastos fijos del mes</h2>
      <p className="mt-1 text-apoyo text-tinta-2">Lo que se paga cada mes venda lo que venda.</p>
      <ul className="mt-4 space-y-3">
        {filas.map((f, i) => (
          <li key={f.id || i} className="grid grid-cols-[1fr_9rem_auto] items-end gap-2">
            <div>
              <label htmlFor={`${base}-n${i}`} className={ETIQUETA}>
                Gasto
              </label>
              <input
                id={`${base}-n${i}`}
                required
                maxLength={80}
                value={f.nombre}
                onChange={(e) => cambiar(i, { nombre: e.target.value })}
                className={CAMPO}
              />
            </div>
            <div>
              <label htmlFor={`${base}-m${i}`} className={ETIQUETA}>
                Por mes ($)
              </label>
              <input
                id={`${base}-m${i}`}
                required
                type="number"
                inputMode="numeric"
                min={0}
                step={1000}
                value={f.monto}
                onChange={(e) => cambiar(i, { monto: e.target.value })}
                className={CAMPO}
              />
            </div>
            <button
              type="button"
              aria-label={`Quitar ${f.nombre || 'gasto'}`}
              onClick={() => setFilas((fs) => fs.filter((_, j) => j !== i))}
              className={BOTON_TEXTO}
            >
              Quitar
            </button>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setFilas((fs) => [...fs, { id: '', nombre: '', monto: '' }])}
          className={BOTON_SECUNDARIO}
        >
          Agregar gasto
        </button>
        <p className="text-apoyo text-tinta-2">
          Total mensual: <span className="font-semibold tabular-nums text-tinta">{formatPrecio(total)}</span>
        </p>
      </div>
      <button type="submit" disabled={guardando} className={`${BOTON_PRINCIPAL} mt-4`}>
        {guardando ? 'Guardando…' : 'Guardar gastos'}
      </button>
    </form>
  );
}
