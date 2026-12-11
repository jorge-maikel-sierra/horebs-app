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
  'btn-press min-h-11 rounded-lg border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] px-3 text-sm font-semibold text-[color:var(--pos-texto)] hover:bg-[color:var(--pos-suave)] disabled:opacity-60';

function FilaVariante({
  variante,
  editable,
  guardando,
  onPrecio,
}: {
  variante: Variante;
  editable: boolean;
  guardando: boolean;
  onPrecio: (precio: number) => void;
}) {
  const [valor, setValor] = useState(String(variante.precio));
  const cambio = Number(valor) !== variante.precio && valor.trim() !== '';
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
      <span className="min-w-0 text-[color:var(--pos-secundario)]">
        {variante.nombre}
      </span>
      {editable ? (
        <span className="flex items-center gap-2">
          <input
            inputMode="numeric"
            aria-label={`Precio ${variante.nombre}`}
            value={valor}
            onChange={(e) => setValor(e.target.value.replace(/\D/g, ''))}
            className="h-10 w-28 rounded-lg border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] px-2 text-right tabular-nums text-[color:var(--pos-texto)]"
          />
          {cambio && (
            <button
              type="button"
              disabled={guardando}
              onClick={() => onPrecio(Number(valor))}
              className="btn-press h-10 rounded-lg bg-[color:var(--pos-primario)] px-3 text-sm font-bold text-white disabled:opacity-60"
            >
              Guardar
            </button>
          )}
        </span>
      ) : (
        <strong className="tabular-nums">{formatPrecio(variante.precio)}</strong>
      )}
    </li>
  );
}

function TarjetaProducto({
  p,
  esAdmin,
  guardando,
  onAgotar,
  onPrecio,
}: {
  p: Producto;
  esAdmin: boolean;
  guardando: boolean;
  onAgotar: () => void;
  onPrecio: (varianteId: string, precio: number) => void;
}) {
  return (
    <article className="min-w-0 rounded-2xl border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate font-semibold text-[color:var(--pos-texto)]">
            {p.destacado && <span aria-hidden="true">★ </span>}
            {p.nombre}
          </h2>
          <p className="text-xs text-[color:var(--pos-secundario)]">
            {p.categoria}
          </p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
            p.activo
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
              : 'bg-[color:var(--pos-error-suave)] text-[color:var(--pos-error)]'
          }`}
        >
          {p.activo ? 'Disponible' : 'Agotado'}
        </span>
      </div>
      <ul className="mt-2 divide-y divide-[color:var(--pos-borde)]">
        {p.variantes.map((v) => (
          <FilaVariante
            key={`${v.id}-${v.precio}`}
            variante={v}
            editable={esAdmin}
            guardando={guardando}
            onPrecio={(precio) => onPrecio(v.id, precio)}
          />
        ))}
      </ul>
      <button
        type="button"
        disabled={guardando}
        onClick={onAgotar}
        className={`${BOTON} mt-3 w-full`}
      >
        {p.activo ? 'Agotar' : 'Volver a vender'}
      </button>
    </article>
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
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {visibles.map((p) => (
          <TarjetaProducto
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
            onPrecio={(varianteId, precio) =>
              guardar(
                `/admin/productos/${p.id}/variantes/${varianteId}`,
                { precio },
                'Precio actualizado',
              )
            }
          />
        ))}
      </div>
      <AvisoFlotante aviso={aviso} />
    </div>
  );
}
