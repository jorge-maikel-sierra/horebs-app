'use client';

import { useState } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';
import type { UnidadMedida } from '@/lib/formato';
import ModalBase from '@/components/ModalBase';
import type { Insumo } from './tipos';

const UNIDADES: { valor: UnidadMedida; label: string }[] = [
  { valor: 'g', label: 'Gramos' },
  { valor: 'ml', label: 'Mililitros' },
  { valor: 'unidad', label: 'Unidades' },
];

const FORM_VACIO = {
  nombre: '',
  categoria: '',
  unidad_medida: 'g' as UnidadMedida,
  stock_minimo_g: '',
  proveedor_principal: '',
};

const CAMPO =
  'h-10 w-full rounded-lg border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] px-3 text-sm';
const ETIQUETA = 'mb-1 block text-xs font-semibold text-[color:var(--pos-secundario)]';

export default function NuevoInsumoModal({
  categorias,
  onCreado,
  onCerrar,
}: {
  categorias: string[];
  onCreado: (insumo: Insumo) => void;
  onCerrar: () => void;
}) {
  const [form, setForm] = useState(FORM_VACIO);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function crear() {
    setError(null);
    if (!form.nombre.trim() || !form.categoria.trim()) {
      setError('Escribe el nombre y la categoría del insumo.');
      return;
    }
    setGuardando(true);
    try {
      const res = await adminFetch('/inventario/insumos', {
        method: 'POST',
        body: JSON.stringify({
          nombre: form.nombre,
          categoria: form.categoria,
          unidad_medida: form.unidad_medida,
          stock_minimo_g: form.stock_minimo_g ? Number(form.stock_minimo_g) : undefined,
          proveedor_principal: form.proveedor_principal || undefined,
        }),
      });
      if (!res.ok) throw new Error(await leerErrorApi(res, 'No se pudo crear el insumo.'));
      onCreado(await res.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear el insumo.');
      setGuardando(false);
    }
  }

  return (
    <ModalBase
      titulo="Nuevo insumo"
      subtitulo="Empieza en cero: súbele stock con una compra o un ajuste."
      ancho="sm"
      cerrarConFondo={false}
      bloqueado={guardando}
      onCerrar={onCerrar}
      pie={
        <div className="flex justify-end gap-2">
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
            onClick={crear}
            className="btn-press min-h-10 rounded-lg bg-[color:var(--pos-primario)] px-4 text-sm font-semibold text-white hover:bg-[color:var(--pos-primario-hover)] disabled:opacity-50"
          >
            {guardando ? 'Guardando…' : 'Crear insumo'}
          </button>
        </div>
      }
    >
      <div className="space-y-3">
        <div>
          <label htmlFor="ins-nombre" className={ETIQUETA}>Nombre</label>
          <input
            id="ins-nombre"
            value={form.nombre}
            onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
            placeholder="Ej: Queso mozzarella"
            className={CAMPO}
          />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="ins-categoria" className={ETIQUETA}>Categoría</label>
            <input
              id="ins-categoria"
              list="ins-categorias"
              value={form.categoria}
              onChange={(e) => setForm((f) => ({ ...f, categoria: e.target.value }))}
              placeholder="Ej: Lácteos"
              className={CAMPO}
            />
            <datalist id="ins-categorias">
              {categorias.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </div>
          <div>
            <label htmlFor="ins-unidad" className={ETIQUETA}>Se mide en</label>
            <select
              id="ins-unidad"
              value={form.unidad_medida}
              onChange={(e) =>
                setForm((f) => ({ ...f, unidad_medida: e.target.value as UnidadMedida }))
              }
              className={CAMPO}
            >
              {UNIDADES.map((u) => (
                <option key={u.valor} value={u.valor}>
                  {u.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div>
          <label htmlFor="ins-minimo" className={ETIQUETA}>
            Avisar cuando quede menos de ({form.unidad_medida === 'unidad' ? 'unidades' : form.unidad_medida})
          </label>
          <input
            id="ins-minimo"
            type="number"
            min={0}
            inputMode="decimal"
            value={form.stock_minimo_g}
            onChange={(e) => setForm((f) => ({ ...f, stock_minimo_g: e.target.value }))}
            placeholder="Ej: 2000"
            className={CAMPO}
          />
        </div>
        <div>
          <label htmlFor="ins-proveedor" className={ETIQUETA}>Proveedor (opcional)</label>
          <input
            id="ins-proveedor"
            value={form.proveedor_principal}
            onChange={(e) => setForm((f) => ({ ...f, proveedor_principal: e.target.value }))}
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
