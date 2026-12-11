'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';
import { formatPrecio } from '@/lib/formato';
import { useAviso } from '@/lib/use-aviso';
import { useRol } from '@/lib/use-rol';
import AvisoFlotante from '@/components/AvisoFlotante';
import CargandoSkeleton from '@/components/CargandoSkeleton';
import EstadoVacio from '@/components/EstadoVacio';

type Variante = { id: string; nombre: string; precio: number; activo: boolean };
type Producto = {
  id: string;
  nombre: string;
  categoria: string;
  activo: boolean;
  destacado: boolean;
  variantes: Variante[];
};

const BOTON =
  'btn-press min-h-10 rounded-lg border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] px-4 text-sm font-semibold text-[color:var(--pos-texto)] hover:bg-[color:var(--pos-suave)] disabled:opacity-60';

const COLUMNAS =
  'md:grid md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,3.2fr)_8rem_auto] md:items-center md:gap-4';

/** Edita los precios de todas las variantes de un producto y guarda solo las que cambiaron. */
function EditorPrecios({
  variantes,
  guardando,
  onGuardar,
  onCancelar,
}: {
  variantes: Variante[];
  guardando: boolean;
  onGuardar: (cambios: { id: string; precio: number }[]) => void;
  onCancelar: () => void;
}) {
  const [valores, setValores] = useState<Record<string, string>>(() =>
    Object.fromEntries(variantes.map((v) => [v.id, String(v.precio)])),
  );
  const cambios = variantes
    .filter((v) => {
      const t = (valores[v.id] ?? '').trim();
      return t !== '' && Number(t) !== v.precio;
    })
    .map((v) => ({ id: v.id, precio: Number(valores[v.id]) }));
  return (
    <div className="flex flex-wrap items-end gap-2">
      {variantes.map((v) => (
        <label key={v.id} className="text-xs text-[color:var(--pos-secundario)]">
          {v.nombre}
          <input
            inputMode="numeric"
            aria-label={`Precio ${v.nombre}`}
            value={valores[v.id] ?? ''}
            onChange={(e) =>
              setValores((prev) => ({ ...prev, [v.id]: e.target.value.replace(/\D/g, '') }))
            }
            className="mt-0.5 block h-10 w-24 rounded-lg border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] px-2 text-right text-sm tabular-nums text-[color:var(--pos-texto)]"
          />
        </label>
      ))}
      <button
        type="button"
        disabled={guardando || cambios.length === 0}
        onClick={() => onGuardar(cambios)}
        className="btn-press h-10 rounded-lg bg-[color:var(--pos-primario)] px-3 text-sm font-bold text-white disabled:opacity-50"
      >
        Guardar
      </button>
      <button type="button" onClick={onCancelar} className={`${BOTON} h-10 min-h-0`}>
        Cancelar
      </button>
    </div>
  );
}

function FilaProducto({
  p,
  esAdmin,
  guardando,
  onAgotar,
  onPrecios,
}: {
  p: Producto;
  esAdmin: boolean;
  guardando: boolean;
  onAgotar: () => void;
  onPrecios: (cambios: { id: string; precio: number }[]) => Promise<void>;
}) {
  const [editando, setEditando] = useState(false);
  return (
    <li
      className={`flex flex-col gap-2 border-t border-[color:var(--pos-borde)] px-4 py-3 first:border-t-0 md:py-4 ${COLUMNAS}`}
    >
      <div className="min-w-0">
        <p className="truncate font-bold text-[color:var(--pos-texto)]">
          {p.destacado && <span aria-hidden="true">★ </span>}
          {p.nombre}
        </p>
        <p className="text-xs text-[color:var(--pos-secundario)] md:hidden">{p.categoria}</p>
      </div>
      <p className="hidden text-sm text-[color:var(--pos-texto)] md:block">{p.categoria}</p>
      <div className="min-w-0 text-sm text-[color:var(--pos-texto)]">
        {editando ? (
          <EditorPrecios
            variantes={p.variantes}
            guardando={guardando}
            onCancelar={() => setEditando(false)}
            onGuardar={async (cambios) => {
              await onPrecios(cambios);
              setEditando(false);
            }}
          />
        ) : (
          <ul className="flex flex-wrap gap-x-1.5 tabular-nums">
            {p.variantes.map((v, i) => (
              <li key={v.id} title={v.nombre} className="whitespace-nowrap">
                {i > 0 && <span className="mr-1.5 text-[color:var(--pos-secundario)]">/</span>}
                <span className="mr-1 text-xs text-[color:var(--pos-secundario)]">{v.nombre}</span>
                {formatPrecio(v.precio)}
              </li>
            ))}
          </ul>
        )}
      </div>
      <span
        className={`w-fit rounded-full px-2.5 py-1 text-xs font-bold ${
          p.activo
            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
            : 'bg-[color:var(--pos-error-suave)] text-[color:var(--pos-error)]'
        }`}
      >
        {p.activo ? '● Disponible' : '● Agotado'}
      </span>
      <div className="flex gap-2">
        <button type="button" disabled={guardando} onClick={onAgotar} className={BOTON}>
          {p.activo ? 'Agotar' : 'Volver a vender'}
        </button>
        {esAdmin && !editando && (
          <button type="button" disabled={guardando} onClick={() => setEditando(true)} className={BOTON}>
            Editar
          </button>
        )}
      </div>
    </li>
  );
}

export default function CatalogoPage() {
  const { aviso, mostrar } = useAviso();
  const { rol } = useRol();
  const [productos, setProductos] = useState<Producto[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [busqueda, setBusqueda] = useState('');

  const cargar = useCallback(async () => {
    try {
      const res = await adminFetch('/admin/productos');
      if (!res.ok) throw new Error(await leerErrorApi(res, 'No se pudo cargar el catálogo.'));
      setProductos(await res.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido.');
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void cargar();
  }, [cargar]);

  async function guardar(ruta: string, cuerpo: object, ok: string) {
    setGuardando(true);
    try {
      const res = await adminFetch(ruta, { method: 'PATCH', body: JSON.stringify(cuerpo) });
      if (!res.ok) throw new Error(await leerErrorApi(res, 'No se pudo guardar el cambio.'));
      const nuevo: Producto = await res.json();
      setProductos((prev) => (prev ?? []).map((x) => (x.id === nuevo.id ? nuevo : x)));
      mostrar(ok);
    } catch (err) {
      mostrar(err instanceof Error ? err.message : 'No se pudo guardar el cambio.');
    } finally {
      setGuardando(false);
    }
  }

  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return (productos ?? []).filter(
      (p) => !q || `${p.nombre} ${p.categoria}`.toLowerCase().includes(q),
    );
  }, [productos, busqueda]);

  return (
    <div className="flex-1 bg-[color:var(--pos-fondo)] p-4 text-[color:var(--pos-texto)] sm:p-6 lg:p-8">
      <h1 className="text-2xl font-bold">Catálogo de productos</h1>
      <p className="mt-1 text-sm text-[color:var(--pos-secundario)]">
        Control de precios y disponibilidad · COP
      </p>
      <input
        type="search"
        value={busqueda}
        onChange={(e) => setBusqueda(e.target.value)}
        placeholder="Buscar producto o categoría…"
        aria-label="Buscar producto"
        className="mt-4 h-11 w-full max-w-md rounded-lg border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] px-3 text-sm"
      />
      {error && (
        <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
      {productos === null && !error && <CargandoSkeleton filas={5} />}
      {productos && visibles.length === 0 && <EstadoVacio>No hay productos.</EstadoVacio>}
      {visibles.length > 0 && (
        <div className="mt-4 overflow-hidden rounded-2xl border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)]">
          <div
            aria-hidden="true"
            className={`hidden border-b border-[color:var(--pos-borde)] px-4 py-3 text-sm font-bold text-[color:var(--pos-secundario)] md:grid ${COLUMNAS}`}
          >
            <span>Producto</span>
            <span>Categoría</span>
            <span>Precios</span>
            <span>Disponibilidad</span>
            <span>Acciones</span>
          </div>
          <ul>
            {visibles.map((p) => (
              <FilaProducto
                key={p.id}
                p={p}
                esAdmin={rol === 'admin'}
                guardando={guardando}
                onAgotar={() =>
                  guardar(
                    `/admin/productos/${p.id}`,
                    { activo: !p.activo },
                    p.activo ? `${p.nombre} agotado` : `${p.nombre} disponible`,
                  )
                }
                onPrecios={async (cambios) => {
                  for (const c of cambios) {
                    await guardar(
                      `/admin/productos/${p.id}/variantes/${c.id}`,
                      { precio: c.precio },
                      'Precio actualizado',
                    );
                  }
                }}
              />
            ))}
          </ul>
        </div>
      )}
      <AvisoFlotante aviso={aviso} />
    </div>
  );
}
