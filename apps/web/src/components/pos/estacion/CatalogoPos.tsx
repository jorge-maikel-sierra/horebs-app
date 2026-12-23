'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { CAMPO } from '@/components/formulario/estilos';
import Segmentado from '@/components/formulario/Segmentado';
import Icono from '@/components/tienda/Icono';
import { formatPrecio } from '@/lib/formato';
import {
  FILTROS_CATEGORIA,
  coincideBusqueda,
  coincideFiltro,
  nombreAdicional,
  esAdicional,
  nombreCorto,
  precioTarjeta,
  type Categoria,
  type FiltroCategoria,
  type Producto,
  type Tamano,
} from '@/lib/pos/catalogo';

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
      className="presionable flex h-full w-full flex-col overflow-hidden rounded-tarjeta bg-superficie text-left disabled:cursor-not-allowed disabled:opacity-60"
    >
      <div className="relative aspect-[4/3] w-full bg-relleno">
        {p.imagen_url ? (
          <Image src={p.imagen_url} alt="" fill sizes="220px" className="object-cover" />
        ) : (
          <span className="absolute inset-0 grid place-items-center text-tinta-2">
            <Icono nombre="horno" tamano={32} />
          </span>
        )}
      </div>
      <div className="p-3">
        <p className="line-clamp-2 text-titular">{esAdicional(p) ? nombreAdicional(p) : nombreCorto(p)}</p>
        <p className="text-apoyo text-tinta-2 tabular-nums">
          {agotado ? 'No disponible' : `${desde ? 'Desde ' : ''}${formatPrecio(precio)}`}
        </p>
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
}: {
  productos: Producto[];
  categorias: Categoria[];
  cargando: boolean;
  error: string | null;
  onElegir: (p: Producto) => void;
}) {
  const [q, setQ] = useState('');
  const [filtro, setFiltro] = useState<FiltroCategoria>('todas');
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
        (p) => coincideFiltro(p, filtro, categorias) && coincideBusqueda(p, q),
      ),
    [productos, categorias, filtro, q],
  );

  return (
    <section aria-label="Catálogo" className="flex h-full min-w-0 flex-col">
      <div className="space-y-3 px-4 pt-1 pb-2 max-lg:pt-4">
        <label className="block">
          <span className="sr-only">Buscar pizza, bebida o producto</span>
          <input
            ref={buscador}
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar producto"
            className={CAMPO}
          />
        </label>
        <Segmentado
          unaFilaEnMovil
          etiqueta="Categorías"
          valor={filtro}
          onCambiar={setFiltro}
          opciones={FILTROS_CATEGORIA.map((f) => ({ valor: f.id, texto: f.etiqueta }))}
        />
        <p className="sr-only" aria-live="polite">{visibles.length} productos</p>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto p-4 pb-24 pt-2 md:pb-4">
        {error ? (
          <p role="alert" className="rounded-control bg-peligro-suave p-4 text-apoyo text-peligro">{error}</p>
        ) : cargando ? (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-4" aria-busy="true">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="esqueleto h-48 rounded-tarjeta" />
            ))}
          </div>
        ) : visibles.length === 0 ? (
          <p className="py-16 text-center text-apoyo text-tinta-2">Ningún producto coincide con la búsqueda o los filtros.</p>
        ) : (
          <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-4">
            {visibles.map((p) => (
              <li key={p.id} className="flex">
                <Tarjeta p={p} tamano="todos" onElegir={onElegir} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
