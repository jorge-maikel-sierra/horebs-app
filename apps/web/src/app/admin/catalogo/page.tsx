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
import ModalBase from '@/components/ModalBase';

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
  'btn-press min-h-11 rounded-lg border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] px-4 text-sm font-semibold text-[color:var(--pos-texto)] hover:bg-[color:var(--pos-suave)] disabled:opacity-60 md:min-h-10';

const COLUMNAS =
  'md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,3.2fr)_8rem_auto] md:items-center md:gap-4';

/** Modal para editar los precios de todas las variantes de un producto; guarda solo las que cambiaron. */
function ModalEditarPrecios({
  producto,
  guardando,
  onGuardar,
  onCerrar,
}: {
  producto: Producto;
  guardando: boolean;
  onGuardar: (cambios: { id: string; precio: number }[]) => void;
  onCerrar: () => void;
}) {
  const { variantes } = producto;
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
    <ModalBase
      titulo="Editar precios"
      subtitulo={producto.nombre}
      ancho="sm"
      cerrarConFondo={false}
      bloqueado={guardando}
      onCerrar={onCerrar}
      pie={
        <div className="grid grid-cols-2 gap-2">
          <button type="button" disabled={guardando} onClick={onCerrar} className={BOTON}>
            Cancelar
          </button>
          <button
            type="button"
            disabled={guardando || cambios.length === 0}
            onClick={() => onGuardar(cambios)}
            className="btn-press min-h-11 rounded-lg bg-[color:var(--pos-primario)] px-4 text-sm font-bold text-white disabled:opacity-50 md:min-h-10"
          >
            {guardando ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      }
    >
      <div className="space-y-3">
        {variantes.map((v) => (
          <label
            key={v.id}
            className="flex items-center justify-between gap-3 text-sm font-semibold text-zinc-800 dark:text-zinc-100"
          >
            <span className="min-w-0">{v.nombre}</span>
            <input
              inputMode="numeric"
              aria-label={`Precio ${v.nombre}`}
              value={valores[v.id] ?? ''}
              onChange={(e) =>
                setValores((prev) => ({ ...prev, [v.id]: e.target.value.replace(/\D/g, '') }))
              }
              className="h-11 w-36 rounded-lg border border-zinc-300 bg-white px-3 text-right text-base tabular-nums text-zinc-900 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50"
            />
          </label>
        ))}
      </div>
    </ModalBase>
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
      className={`grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-3 border-t border-[color:var(--pos-borde)] px-4 py-4 first:border-t-0 ${COLUMNAS}`}
    >
      <div className="order-1 min-w-0 md:order-none">
        <p className="font-bold leading-snug text-[color:var(--pos-texto)] md:truncate">
          {p.destacado && <span aria-hidden="true">★ </span>}
          {p.nombre}
        </p>
        <p className="text-xs text-[color:var(--pos-secundario)] md:hidden">{p.categoria}</p>
      </div>
      <p className="hidden text-sm text-[color:var(--pos-texto)] md:order-none md:block">{p.categoria}</p>
      <div className="order-3 col-span-2 min-w-0 text-sm text-[color:var(--pos-texto)] md:order-none md:col-span-1">
        <ul className="grid grid-cols-[repeat(auto-fit,minmax(5.5rem,1fr))] gap-2 tabular-nums md:flex md:flex-wrap md:gap-x-1.5">
          {p.variantes.map((v, i) => (
            <li
              key={v.id}
              title={v.nombre}
              className="flex flex-col rounded-lg bg-[color:var(--pos-suave)] px-3 py-2 font-semibold md:inline md:whitespace-nowrap md:rounded-none md:bg-transparent md:p-0 md:font-normal"
            >
              {i > 0 && <span className="mr-1.5 hidden text-[color:var(--pos-secundario)] md:inline">/</span>}
              <span className="text-xs font-normal text-[color:var(--pos-secundario)] md:mr-1">{v.nombre}</span>
              {formatPrecio(v.precio)}
            </li>
          ))}
        </ul>
      </div>
      <span
        className={`order-2 w-fit whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-bold md:order-none ${
          p.activo
            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
            : 'bg-[color:var(--pos-error-suave)] text-[color:var(--pos-error)]'
        }`}
      >
        {p.activo ? '● Disponible' : '● Agotado'}
      </span>
      <div className="order-4 col-span-2 flex gap-2 md:order-none md:col-span-1">
        <button
          type="button"
          disabled={guardando}
          onClick={onAgotar}
          className={`${BOTON} flex-1 md:flex-none`}
        >
          {p.activo ? 'Agotar' : 'Volver a vender'}
        </button>
        {esAdmin && (
          <button
            type="button"
            disabled={guardando}
            onClick={() => setEditando(true)}
            className={`${BOTON} flex-1 md:flex-none`}
          >
            Editar
          </button>
        )}
      </div>
      {editando && (
        <ModalEditarPrecios
          producto={p}
          guardando={guardando}
          onCerrar={() => setEditando(false)}
          onGuardar={async (cambios) => {
            await onPrecios(cambios);
            setEditando(false);
          }}
        />
      )}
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
