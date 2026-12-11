'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { formatPrecio } from '@/lib/formato';
import {
  FILTROS_CATEGORIA,
  TAMANOS,
  coincideBusqueda,
  coincideFiltro,
  esPizza,
  nombreAdicional,
  esAdicional,
  nombreCorto,
  precioTarjeta,
  type Categoria,
  type FiltroCategoria,
  type Producto,
  type Tamano,
} from '@/lib/pos/catalogo';

function Chip({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={activo}
      className={`min-h-11 shrink-0 rounded-lg border px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--pos-primario)] ${
        activo ? 'border-[color:var(--pos-primario)] bg-[color:var(--pos-suave)] text-[color:var(--pos-marca)]' : 'border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] text-[color:var(--pos-secundario)] hover:bg-[color:var(--pos-fondo)]'
      }`}
    >
      {children}
    </button>
  );
}

function Tarjeta({
  p,
  tamano,
  onElegir,
}: {
  p: Producto;
  tamano: Tamano | 'todos';
  onElegir: (p: Producto) => void;
}) {
  const { precio, desde } = precioTarjeta(p, tamano);
  // Sin precio para el tamaño filtrado: se deshabilita en vez de adivinar uno.
  const agotado = p.variantes.length === 0 || precio === null;
  return (
    <button
      type="button"
      disabled={agotado}
      onClick={() => onElegir(p)}
      className="group flex h-full w-full flex-col overflow-hidden rounded-xl border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] text-left shadow-sm transition hover:border-[color:var(--pos-primario)] hover:shadow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--pos-primario)] disabled:cursor-not-allowed disabled:opacity-50"
    >
      <div className="relative aspect-[4/3] w-full bg-[color:var(--pos-fondo)]">
        {p.imagen_url ? (
          <Image src={p.imagen_url} alt={p.nombre} fill sizes="220px" className="object-cover" />
        ) : (
          <span className="absolute inset-0 grid place-items-center text-3xl" aria-hidden="true">🍕</span>
        )}
        {p.destacado && (
          <span className="absolute left-2 top-2 rounded-full bg-[color:var(--pos-acento)] px-2 py-0.5 text-[11px] font-bold text-[color:var(--pos-marca)]">★ Favorita</span>
        )}
        {agotado && (
          <span className="absolute inset-0 grid place-items-center bg-white/70 text-sm font-bold text-[color:var(--pos-error)]">No disponible</span>
        )}
      </div>
      <div className="flex items-end justify-between gap-2 p-3">
        <div className="min-w-0">
          <p className="line-clamp-2 text-sm font-bold">{esAdicional(p) ? nombreAdicional(p) : nombreCorto(p)}</p>
          <p className="text-sm text-[color:var(--pos-secundario)]">
            {precio === null ? 'Sin precio' : `${desde ? 'Desde ' : ''}${formatPrecio(precio)}`}
          </p>
        </div>
        <span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[color:var(--pos-primario)] text-xl font-bold text-white group-disabled:bg-[color:var(--pos-borde)]">+</span>
      </div>
    </button>
  );
}

export default function CatalogoPos({
  productos,
  categorias,
  cargando,
  error,
  onElegir,
  onNuevoPedido,
}: {
  productos: Producto[];
  categorias: Categoria[];
  cargando: boolean;
  error: string | null;
  onElegir: (p: Producto) => void;
  onNuevoPedido: () => void;
}) {
  const [q, setQ] = useState('');
  const [filtro, setFiltro] = useState<FiltroCategoria>('todas');
  const [tamano, setTamano] = useState<Tamano | 'todos'>('todos');
  const buscador = useRef<HTMLInputElement>(null);

  // Atajo: "/" o Ctrl/⌘+K enfocan el buscador sin soltar el mouse.
  useEffect(() => {
    function tecla(e: KeyboardEvent) {
      const enCampo = ['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement).tagName);
      if ((e.key === '/' && !enCampo) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        buscador.current?.focus();
      }
    }
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, []);

  const visibles = useMemo(
    () =>
      productos.filter(
        (p) =>
          coincideFiltro(p, filtro, categorias) &&
          coincideBusqueda(p, q) &&
          // El filtro de tamaño solo aplica a lo que tiene tamaños (pizzas, adicionales).
          (tamano === 'todos' || p.variantes.some((v) => v.nombre === tamano)),
      ),
    [productos, categorias, filtro, q, tamano],
  );

  return (
    <section aria-label="Catálogo" className="flex h-full min-w-0 flex-col">
      <div className="space-y-3 p-4 pb-2">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-bold">Nueva venta</h2>
            <p className="text-sm text-[color:var(--pos-secundario)]">Selecciona productos para agregar al pedido.</p>
          </div>
          <button
            type="button"
            onClick={onNuevoPedido}
            className="min-h-11 rounded-lg border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] px-4 text-sm font-semibold hover:bg-[color:var(--pos-fondo)] focus-visible:outline-2 focus-visible:outline-[color:var(--pos-primario)]"
          >
            + Nuevo pedido
          </button>
        </div>
        <label className="block">
          <span className="sr-only">Buscar pizza, bebida o producto</span>
          <input
            ref={buscador}
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar pizza, bebida o producto…  ( / )"
            className="h-12 w-full rounded-xl border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] px-4 text-base outline-none focus:border-[color:var(--pos-primario)] focus:ring-2 focus:ring-[color:var(--pos-suave)]"
          />
        </label>
        <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Categorías">
          {FILTROS_CATEGORIA.map((f) => (
            <Chip key={f.id} activo={filtro === f.id} onClick={() => setFiltro(f.id)}>{f.etiqueta}</Chip>
          ))}
        </div>
        <div className="flex items-center justify-between gap-2">
          <div className="flex gap-2 overflow-x-auto" role="group" aria-label="Tamaños">
            <Chip activo={tamano === 'todos'} onClick={() => setTamano('todos')}>Todos</Chip>
            {TAMANOS.map((t) => (
              <Chip key={t} activo={tamano === t} onClick={() => setTamano(t)}>{t}</Chip>
            ))}
          </div>
          <p className="shrink-0 text-xs text-[color:var(--pos-secundario)]" aria-live="polite">{visibles.length} productos</p>
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4 pb-24 pt-2 md:pb-4">
        {error ? (
          <p role="alert" className="rounded-lg bg-[color:var(--pos-error-suave)] p-4 text-sm text-[color:var(--pos-error)]">{error}</p>
        ) : cargando ? (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-4" aria-busy="true">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-48 animate-pulse rounded-xl bg-[color:var(--pos-skeleton)]" />
            ))}
          </div>
        ) : visibles.length === 0 ? (
          <p className="py-16 text-center text-sm text-[color:var(--pos-secundario)]">Ningún producto coincide con la búsqueda o los filtros.</p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-4">
            {visibles.map((p) => (
              <li key={p.id} className="flex">
                <Tarjeta p={p} tamano={esPizza(p) || esAdicional(p) ? tamano : 'todos'} onElegir={onElegir} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
