'use client';

import { useState } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';
import ModalBase from '@/components/ModalBase';
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, CAMPO, ETIQUETA } from './estilos';
import type { InsumoBasico, Subreceta } from './recetas-tipos';

type Componente = { insumo_id: string; cantidad_necesaria_g: string };

const VACIO: Componente = { insumo_id: '', cantidad_necesaria_g: '' };

export default function SubrecetaModal({
  editar,
  insumos,
  onGuardada,
  onCerrar,
}: {
  editar: Subreceta | null;
  insumos: InsumoBasico[];
  onGuardada: () => void;
  onCerrar: () => void;
}) {
  const [nombre, setNombre] = useState(editar?.nombre ?? '');
  const [rendimiento, setRendimiento] = useState(editar ? String(editar.rendimiento_g) : '');
  const [componentes, setComponentes] = useState<Componente[]>(
    editar
      ? editar.componentes.map((c) => ({
          insumo_id: c.insumo_id,
          cantidad_necesaria_g: String(c.cantidad_necesaria_g),
        }))
      : [{ ...VACIO }],
  );
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function cambiar(idx: number, cambios: Partial<Componente>) {
    setComponentes((prev) => prev.map((x, i) => (i === idx ? { ...x, ...cambios } : x)));
  }

  async function guardar() {
    setError(null);
    const validos = componentes.filter((c) => c.insumo_id && c.cantidad_necesaria_g);
    if (!nombre.trim() || !rendimiento || validos.length === 0) {
      setError('Escribe el nombre, cuánto rinde el lote y al menos un insumo con su cantidad.');
      return;
    }
    setGuardando(true);
    try {
      const res = await adminFetch(
        editar ? `/inventario/subrecetas/${editar.id}` : '/inventario/subrecetas',
        {
          method: editar ? 'PATCH' : 'POST',
          body: JSON.stringify({
            nombre,
            rendimiento_g: Number(rendimiento),
            componentes: validos.map((c) => ({
              insumo_id: c.insumo_id,
              cantidad_necesaria_g: Number(c.cantidad_necesaria_g),
            })),
          }),
        },
      );
      if (!res.ok) throw new Error(await leerErrorApi(res, 'No se pudo guardar la subreceta.'));
      onGuardada();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la subreceta.');
      setGuardando(false);
    }
  }

  return (
    <ModalBase
      titulo={editar ? 'Editar subreceta' : 'Nueva subreceta'}
      subtitulo="Una preparación que se reutiliza en varias recetas, como la masa o la salsa."
      ancho="md"
      cerrarConFondo={false}
      bloqueado={guardando}
      onCerrar={onCerrar}
      pie={
        <div className="flex justify-end gap-2">
          <button type="button" disabled={guardando} onClick={onCerrar} className={BOTON_SECUNDARIO}>
            Cancelar
          </button>
          <button type="button" disabled={guardando} onClick={guardar} className={BOTON_PRIMARIO}>
            {guardando ? 'Guardando…' : editar ? 'Guardar cambios' : 'Crear subreceta'}
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-[1fr_7rem] gap-3">
          <div>
            <label htmlFor="sr-nombre" className={ETIQUETA}>Nombre</label>
            <input
              id="sr-nombre"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej: Masa de pizza mediana"
              className={CAMPO}
            />
          </div>
          <div>
            <label htmlFor="sr-rinde" className={ETIQUETA}>Rinde (g)</label>
            <input
              id="sr-rinde"
              type="number"
              min={0}
              inputMode="decimal"
              value={rendimiento}
              onChange={(e) => setRendimiento(e.target.value)}
              className={CAMPO}
            />
          </div>
        </div>
        <div>
          <h3 className="text-sm font-bold">Insumos del lote</h3>
          <ul className="mt-2 space-y-2">
            {componentes.map((c, idx) => (
              <li key={idx} className="grid grid-cols-[1fr_5.5rem_auto] items-center gap-2">
                <select
                  value={c.insumo_id}
                  onChange={(e) => cambiar(idx, { insumo_id: e.target.value })}
                  aria-label={`Insumo ${idx + 1}`}
                  className={CAMPO}
                >
                  <option value="">Elegir insumo</option>
                  {insumos.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.nombre}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={0}
                  inputMode="decimal"
                  value={c.cantidad_necesaria_g}
                  onChange={(e) => cambiar(idx, { cantidad_necesaria_g: e.target.value })}
                  placeholder="Gramos"
                  aria-label={`Gramos del insumo ${idx + 1}`}
                  className={CAMPO}
                />
                <button
                  type="button"
                  onClick={() => setComponentes((prev) => prev.filter((_, i) => i !== idx))}
                  aria-label={`Quitar insumo ${idx + 1}`}
                  className="h-10 w-10 rounded-lg text-lg text-[color:var(--pos-error)]"
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => setComponentes((prev) => [...prev, { ...VACIO }])}
            className="mt-2 min-h-9 text-sm font-semibold text-accent-ink underline"
          >
            Agregar insumo
          </button>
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
