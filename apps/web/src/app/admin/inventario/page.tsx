'use client';

import { useEffect, useMemo, useState } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import { compararUrgencia, nivelInsumo } from '@/lib/inventario-nivel';
import EncabezadoInventario from '@/components/inventario/EncabezadoInventario';
import { BOTON_PRIMARIO } from '@/components/inventario/estilos';
import CargandoSkeleton from '@/components/CargandoSkeleton';
import EstadoVacio from '@/components/EstadoVacio';
import FilaInsumo from '@/components/inventario/FilaInsumo';
import AjusteInsumoModal from '@/components/inventario/AjusteInsumoModal';
import NuevoInsumoModal from '@/components/inventario/NuevoInsumoModal';
import type { Insumo } from '@/components/inventario/tipos';

type FiltroEstado = 'todos' | 'reponer';

const CONTROL =
  'h-10 rounded-lg border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] px-3 text-sm';

function sinTildes(texto: string): string {
  return texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

export default function InventarioInsumosPage() {
  const [insumos, setInsumos] = useState<Insumo[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const [estado, setEstado] = useState<FiltroEstado>('todos');
  const [busqueda, setBusqueda] = useState('');
  const [categoria, setCategoria] = useState('');

  const [creando, setCreando] = useState(false);
  const [ajustandoId, setAjustandoId] = useState<string | null>(null);

  useEffect(() => {
    adminFetch('/inventario/insumos')
      .then(async (res) => {
        if (!res.ok) throw new Error('No se pudieron cargar los insumos.');
        setInsumos(await res.json());
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Error desconocido.'))
      .finally(() => setCargando(false));
  }, []);

  function reemplazar(actualizado: Insumo) {
    setInsumos((prev) => prev.map((i) => (i.id === actualizado.id ? actualizado : i)));
  }

  async function guardarMinimo(id: string, valor: number) {
    setAviso(null);
    const res = await adminFetch(`/inventario/insumos/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ stock_minimo_g: valor }),
    });
    if (res.ok) reemplazar(await res.json());
    else setAviso('No se pudo guardar el mínimo. Inténtalo de nuevo.');
  }

  const categorias = useMemo(
    () => [...new Set(insumos.map((i) => i.categoria))].sort((a, b) => a.localeCompare(b, 'es')),
    [insumos],
  );
  const aReponer = insumos.filter((i) => nivelInsumo(i.stock_actual_g, i.stock_minimo_g) !== 'ok');
  const negativos = insumos.filter((i) => i.stock_actual_g < 0).length;

  const visibles = useMemo(() => {
    const q = sinTildes(busqueda.trim());
    return insumos.filter(
      (i) =>
        (!categoria || i.categoria === categoria) &&
        (!q || sinTildes(`${i.nombre} ${i.categoria} ${i.proveedor_principal ?? ''}`).includes(q)) &&
        (estado === 'todos' || nivelInsumo(i.stock_actual_g, i.stock_minimo_g) !== 'ok'),
    );
  }, [insumos, busqueda, categoria, estado]);

  const grupoReponer = visibles
    .filter((i) => nivelInsumo(i.stock_actual_g, i.stock_minimo_g) !== 'ok')
    .sort(compararUrgencia);
  const grupoOrden = visibles
    .filter((i) => nivelInsumo(i.stock_actual_g, i.stock_minimo_g) === 'ok')
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const ajustando = insumos.find((i) => i.id === ajustandoId) ?? null;
  const hayFiltros = estado !== 'todos' || busqueda !== '' || categoria !== '';

  function limpiarFiltros() {
    setEstado('todos');
    setBusqueda('');
    setCategoria('');
  }

  function grupo(titulo: string, filas: Insumo[]) {
    if (filas.length === 0) return null;
    return (
      <section className="mt-5" aria-label={titulo}>
        <h2 className="mb-2 px-1 text-sm font-bold text-[color:var(--pos-secundario)]">
          {titulo} <span className="tabular-nums font-semibold">({filas.length})</span>
        </h2>
        <ul className="divide-y divide-[color:var(--pos-borde)] overflow-hidden rounded-2xl border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)]">
          {filas.map((i) => (
            <FilaInsumo
              key={i.id}
              insumo={i}
              onAjustar={() => setAjustandoId(i.id)}
              onGuardarMinimo={(v) => guardarMinimo(i.id, v)}
            />
          ))}
        </ul>
      </section>
    );
  }

  return (
    <div className="flex-1 bg-[color:var(--pos-fondo)] p-4 text-[color:var(--pos-texto)] sm:p-6 lg:p-8">
      <EncabezadoInventario
        descripcion="Lo que hay en la cocina, qué falta y cuánto cuesta."
        accion={
          <button type="button" onClick={() => setCreando(true)} className={BOTON_PRIMARIO}>
            Nuevo insumo
          </button>
        }
      />

      {negativos > 0 && (
        <p role="alert" className="mt-4 rounded-xl bg-[color:var(--pos-error-suave)] px-4 py-2.5 text-sm text-[color:var(--pos-error)]">
          {negativos === 1 ? '1 insumo tiene' : `${negativos} insumos tienen`} stock negativo: el
          sistema descontó más de lo que había cargado. Corrígelo con Ajustar.
        </p>
      )}
      {aviso && (
        <p role="alert" className="mt-4 rounded-xl bg-[color:var(--pos-aviso-suave)] px-4 py-2.5 text-sm text-[color:var(--pos-aviso)]">
          {aviso}
        </p>
      )}

      {!cargando && !error && insumos.length > 0 && (
        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            aria-pressed={estado === 'reponer'}
            onClick={() => setEstado((e) => (e === 'reponer' ? 'todos' : 'reponer'))}
            className={`min-h-10 shrink-0 rounded-lg border px-3 text-sm font-semibold transition-colors ${
              estado === 'reponer'
                ? 'border-[color:var(--pos-primario)] bg-[color:var(--pos-suave)] text-[color:var(--pos-texto)]'
                : 'border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] text-[color:var(--pos-secundario)]'
            }`}
          >
            Por reponer <span className="tabular-nums">({aReponer.length})</span>
          </button>
          {categorias.length > 1 && (
            <select
              value={categoria}
              onChange={(e) => setCategoria(e.target.value)}
              aria-label="Categoría"
              className={`${CONTROL} w-28 shrink-0 sm:w-auto sm:max-w-[11rem]`}
            >
              <option value="">Categoría</option>
              {categorias.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          )}
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar"
            aria-label="Buscar insumo"
            className={`${CONTROL} min-w-0 flex-1 sm:max-w-xs`}
          />
        </div>
      )}

      {cargando && <CargandoSkeleton />}
      {error && <p role="alert" className="mt-6 text-sm text-[color:var(--pos-error)]">{error}</p>}
      {!cargando && !error && insumos.length === 0 && (
        <EstadoVacio>Aún no hay insumos. Crea el primero con «Nuevo insumo».</EstadoVacio>
      )}
      {!cargando && insumos.length > 0 && visibles.length === 0 && (
        <EstadoVacio>
          {estado === 'reponer' && !busqueda && !categoria
            ? 'Todo está por encima del mínimo.'
            : 'Ningún insumo coincide con lo que buscas.'}
          {hayFiltros && (
            <>
              {' '}
              <button type="button" onClick={limpiarFiltros} className="font-semibold text-accent-ink underline">
                Ver todos
              </button>
            </>
          )}
        </EstadoVacio>
      )}

      {grupo('Por reponer', grupoReponer)}
      {grupo(grupoReponer.length > 0 ? 'En orden' : 'Todos los insumos', grupoOrden)}

      {creando && (
        <NuevoInsumoModal
          categorias={categorias}
          onCerrar={() => setCreando(false)}
          onCreado={(nuevo) => {
            setInsumos((prev) => [...prev, nuevo]);
            setCreando(false);
          }}
        />
      )}
      {ajustando && (
        <AjusteInsumoModal
          key={ajustando.id}
          insumo={ajustando}
          onCerrar={() => setAjustandoId(null)}
          onGuardado={(actualizado) => {
            reemplazar(actualizado);
            setAjustandoId(null);
          }}
        />
      )}
    </div>
  );
}
