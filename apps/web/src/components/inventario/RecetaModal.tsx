'use client';

import { useState } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';
import ModalBase from '@/components/ModalBase';
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, CAMPO, ETIQUETA } from './estilos';
import type { InsumoBasico, Producto, Receta, Subreceta } from './recetas-tipos';

type Tipo = 'insumo' | 'subreceta';
type Componente = { tipo_componente: Tipo; insumo_id: string; subreceta_id: string; cantidad_necesaria_g: string };

const VACIO: Componente = { tipo_componente: 'insumo', insumo_id: '', subreceta_id: '', cantidad_necesaria_g: '' };

export default function RecetaModal({
  editar,
  insumos,
  subrecetas,
  productos,
  onGuardada,
  onCerrar,
}: {
  editar: Receta | null;
  insumos: InsumoBasico[];
  subrecetas: Subreceta[];
  productos: Producto[];
  onGuardada: () => void;
  onCerrar: () => void;
}) {
  const [nombre, setNombre] = useState(editar?.nombre ?? '');
  const [varianteId, setVarianteId] = useState(editar?.variante_id ?? '');
  const [rendimiento, setRendimiento] = useState(editar?.rendimiento_g ? String(editar.rendimiento_g) : '');
  const [componentes, setComponentes] = useState<Componente[]>(
    editar
      ? editar.componentes.map((c) => ({
          tipo_componente: c.tipo_componente,
          insumo_id: c.insumo_id ?? '',
          subreceta_id: c.subreceta_id ?? '',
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
    const validos = componentes.filter(
      (c) => c.cantidad_necesaria_g && (c.tipo_componente === 'insumo' ? c.insumo_id : c.subreceta_id),
    );
    if (!nombre.trim() || validos.length === 0) {
      setError('Escribe el nombre y al menos un componente con su cantidad.');
      return;
    }
    setGuardando(true);
    try {
      const res = await adminFetch(editar ? `/inventario/recetas/${editar.id}` : '/inventario/recetas', {
        method: editar ? 'PATCH' : 'POST',
        body: JSON.stringify({
          nombre,
          variante_id: varianteId || undefined,
          rendimiento_g: rendimiento ? Number(rendimiento) : undefined,
          componentes: validos.map((c) => ({
            tipo_componente: c.tipo_componente,
            insumo_id: c.tipo_componente === 'insumo' ? c.insumo_id : undefined,
            subreceta_id: c.tipo_componente === 'subreceta' ? c.subreceta_id : undefined,
            cantidad_necesaria_g: Number(c.cantidad_necesaria_g),
          })),
        }),
      });
      if (!res.ok) throw new Error(await leerErrorApi(res, 'No se pudo guardar la receta.'));
      onGuardada();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la receta.');
      setGuardando(false);
    }
  }

  return (
    <ModalBase
      titulo={editar ? 'Editar receta' : 'Nueva receta'}
      subtitulo="Ligada a un producto, descuenta el stock en cada venta."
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
            {guardando ? 'Guardando…' : editar ? 'Guardar cambios' : 'Crear receta'}
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <div>
          <label htmlFor="rc-nombre" className={ETIQUETA}>Nombre</label>
          <input id="rc-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} className={CAMPO} />
        </div>
        <div className="grid gap-3 sm:grid-cols-[1fr_8rem]">
          <div>
            <label htmlFor="rc-producto" className={ETIQUETA}>Producto que descuenta</label>
            <select id="rc-producto" value={varianteId} onChange={(e) => setVarianteId(e.target.value)} className={CAMPO}>
              <option value="">Ligarla después</option>
              {productos.map((p) => (
                <optgroup key={p.id} label={p.nombre}>
                  {p.variantes.map((v) => (
                    <option key={v.id} value={v.id}>
                      {p.nombre} — {v.nombre}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="rc-peso" className={ETIQUETA}>Peso total (g)</label>
            <input
              id="rc-peso"
              type="number"
              min={0}
              inputMode="decimal"
              value={rendimiento}
              onChange={(e) => setRendimiento(e.target.value)}
              placeholder="Opcional"
              className={CAMPO}
            />
          </div>
        </div>
        <div>
          <h3 className="text-sm font-bold">Componentes</h3>
          <ul className="mt-2 space-y-3">
            {componentes.map((c, idx) => (
              <li key={idx} className="space-y-2 rounded-xl border border-[color:var(--pos-borde)] p-3">
                <div className="grid grid-cols-[6.5rem_1fr] gap-2">
                  <select
                    value={c.tipo_componente}
                    onChange={(e) =>
                      cambiar(idx, { tipo_componente: e.target.value as Tipo, insumo_id: '', subreceta_id: '' })
                    }
                    aria-label={`Tipo del componente ${idx + 1}`}
                    className={CAMPO}
                  >
                    <option value="insumo">Insumo</option>
                    <option value="subreceta">Subreceta</option>
                  </select>
                  {c.tipo_componente === 'insumo' ? (
                    <select
                      value={c.insumo_id}
                      onChange={(e) => cambiar(idx, { insumo_id: e.target.value })}
                      aria-label={`Insumo del componente ${idx + 1}`}
                      className={CAMPO}
                    >
                      <option value="">Elegir insumo</option>
                      {insumos.map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.nombre}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <select
                      value={c.subreceta_id}
                      onChange={(e) => cambiar(idx, { subreceta_id: e.target.value })}
                      aria-label={`Subreceta del componente ${idx + 1}`}
                      className={CAMPO}
                    >
                      <option value="">Elegir subreceta</option>
                      {subrecetas.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.nombre}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    inputMode="decimal"
                    value={c.cantidad_necesaria_g}
                    onChange={(e) => cambiar(idx, { cantidad_necesaria_g: e.target.value })}
                    placeholder="Gramos"
                    aria-label={`Gramos del componente ${idx + 1}`}
                    className={`${CAMPO} flex-1`}
                  />
                  {componentes.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setComponentes((prev) => prev.filter((_, i) => i !== idx))}
                      className="min-h-9 shrink-0 px-1 text-sm font-semibold text-[color:var(--pos-error)]"
                    >
                      Quitar
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => setComponentes((prev) => [...prev, { ...VACIO }])}
            className="mt-2 min-h-9 text-sm font-semibold text-accent-ink underline"
          >
            Agregar componente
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
