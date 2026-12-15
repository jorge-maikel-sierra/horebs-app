'use client';

import { useEffect, useRef } from 'react';
import Segmentado from '@/components/formulario/Segmentado';
import { FOCO } from '@/components/formulario/estilos';
import type {
  Directorio,
  OrdenClientes,
  Segmento,
} from '@/lib/clientes-directorio';
import { IconLupa, IconX } from './iconos';

function IconOrden() {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
      <path d="M7 4v16M7 20l-3-3M7 20l3-3M17 20V4M17 4l-3 3M17 4l3 3" />
    </svg>
  );
}

const ORDENES: { valor: OrdenClientes; texto: string }[] = [
  { valor: 'auto', texto: 'Mejor coincidencia' },
  { valor: 'recientes', texto: 'Más recientes' },
  { valor: 'ultimo', texto: 'Compró hace menos' },
  { valor: 'nombre', texto: 'Nombre (A-Z)' },
  { valor: 'pedidos', texto: 'Más pedidos' },
  { valor: 'gasto', texto: 'Mayor gasto' },
  { valor: 'puntos', texto: 'Más puntos' },
];

export default function FiltrosClientes({
  q,
  onQ,
  segmento,
  onSegmento,
  orden,
  onOrden,
  conteos,
}: {
  q: string;
  onQ: (q: string) => void;
  segmento: Segmento;
  onSegmento: (s: Segmento) => void;
  orden: OrdenClientes;
  onOrden: (o: OrdenClientes) => void;
  conteos: Directorio['conteos'] | null;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  // Atajo "/" para enfocar el buscador, como en Pedidos.
  useEffect(() => {
    function onTecla(e: KeyboardEvent) {
      if (e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (
        el &&
        (el.tagName === 'INPUT' ||
          el.tagName === 'TEXTAREA' ||
          el.tagName === 'SELECT' ||
          el.isContentEditable)
      ) {
        return;
      }
      if (document.querySelector('[role="dialog"], [role="alertdialog"]'))
        return;
      e.preventDefault();
      inputRef.current?.focus();
    }
    window.addEventListener('keydown', onTecla);
    return () => window.removeEventListener('keydown', onTecla);
  }, []);

  const opciones = [
    { valor: 'todos' as Segmento, texto: 'Todos', conteo: conteos?.todos },
    { valor: 'recurrentes' as Segmento, texto: 'Recurrentes', conteo: conteos?.recurrentes },
    { valor: 'nuevos' as Segmento, texto: 'Nuevos (30 días)', conteo: conteos?.nuevos },
    { valor: 'sin_pedidos' as Segmento, texto: 'Sin pedidos', conteo: conteos?.sin_pedidos },
    { valor: 'con_puntos' as Segmento, texto: 'Con puntos', conteo: conteos?.con_puntos },
  ];
  const selectOrden = (
    <select
      aria-label="Ordenar clientes"
      value={orden}
      onChange={(e) => onOrden(e.target.value as OrdenClientes)}
      className={`h-8 max-w-[7.5rem] cursor-pointer rounded-lg bg-transparent pr-1 pl-1 text-sm font-semibold text-[color:var(--pos-texto)] sm:max-w-none ${FOCO}`}
    >
      {ORDENES.map((o) => (
        <option key={o.valor} value={o.valor} className="text-zinc-900">
          {o.texto}
        </option>
      ))}
    </select>
  );

  return (
    <div className="space-y-2 sm:space-y-3">
      <div className="flex items-center gap-2">
      <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] px-3 text-[color:var(--pos-secundario)] shadow-sm sm:px-3.5 transition focus-within:border-brand-orange focus-within:ring-2 focus-within:ring-brand-orange/25 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">
        <IconLupa />
        <input
          ref={inputRef}
          type="search"
          value={q}
          onChange={(e) => onQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape' && q) {
              e.preventDefault();
              onQ('');
            }
          }}
          placeholder="Buscar nombre, teléfono, correo…"
          aria-label="Buscar clientes"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          className="h-10 min-w-0 flex-1 sm:h-12 appearance-none bg-transparent text-base text-zinc-900 outline-none placeholder:text-zinc-400 sm:text-sm dark:text-zinc-50 dark:placeholder:text-zinc-500 [&::-webkit-search-cancel-button]:hidden"
        />
        {q ? (
          <button
            type="button"
            onClick={() => {
              onQ('');
              inputRef.current?.focus();
            }}
            aria-label="Borrar búsqueda"
            className={`btn-press flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 ${FOCO}`}
          >
            <IconX />
          </button>
        ) : (
          <kbd
            aria-hidden="true"
            className="hidden h-6 min-w-6 items-center justify-center rounded-md border border-zinc-300 px-1.5 font-mono text-xs text-zinc-500 sm:flex dark:border-zinc-700 dark:text-zinc-400"
          >
            /
          </kbd>
        )}
      </div>
      <label className="inline-flex h-10 shrink-0 items-center rounded-xl border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] pr-1 pl-2 text-[color:var(--pos-secundario)] sm:hidden">
        <span className="sr-only">Ordenar</span>
        <IconOrden />
        {selectOrden}
      </label>
      </div>

      {/* Teléfono: chips en una sola fila que se desliza, sin partir la pantalla. */}
      <div
        role="group"
        aria-label="Tipo de cliente"
        className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-0.5 sm:hidden"
      >
        {opciones.map((o) => {
          const activo = segmento === o.valor;
          return (
            <button
              key={o.valor}
              type="button"
              aria-pressed={activo}
              onClick={() => onSegmento(o.valor)}
              className={`btn-press flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold whitespace-nowrap ${FOCO} ${
                activo
                  ? 'border-brand-orange bg-brand-orange/10 text-accent-ink'
                  : 'border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] text-[color:var(--pos-secundario)]'
              }`}
            >
              {o.texto}
              <span className="text-xs font-bold tabular-nums">{o.conteo}</span>
            </button>
          );
        })}
      </div>

      <div className="hidden gap-2 sm:flex sm:flex-col lg:flex-row lg:items-center lg:justify-between">
        <Segmentado
          etiqueta="Tipo de cliente"
          valor={segmento}
          onCambiar={onSegmento}
          opciones={opciones}
        />
        <label className="inline-flex h-10 w-fit items-center gap-2 rounded-xl border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] pr-1 pl-3.5 text-sm text-[color:var(--pos-secundario)]">
          <span className="whitespace-nowrap">Ordenar</span>
          {selectOrden}
        </label>
      </div>
    </div>
  );
}
