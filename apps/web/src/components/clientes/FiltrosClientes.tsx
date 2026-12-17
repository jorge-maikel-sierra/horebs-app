'use client';

import { useEffect, useRef } from 'react';
import { BOTON_REDONDO, CAMPO } from '@/components/formulario/estilos';
import Segmentado from '@/components/formulario/Segmentado';
import type {
  Directorio,
  OrdenClientes,
  Segmento,
} from '@/lib/clientes-directorio';
import { IconLupa, IconX } from './iconos';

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
    { valor: 'nuevos' as Segmento, texto: 'Nuevos', conteo: conteos?.nuevos },
    { valor: 'sin_pedidos' as Segmento, texto: 'Sin pedidos', conteo: conteos?.sin_pedidos },
    { valor: 'con_puntos' as Segmento, texto: 'Con puntos', conteo: conteos?.con_puntos },
  ];
  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <span className="pointer-events-none absolute inset-y-0 left-3.5 flex items-center text-tinta-2">
            <IconLupa />
          </span>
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
            placeholder="Nombre, teléfono o correo"
            aria-label="Buscar clientes"
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
            className={`${CAMPO} pr-11 !pl-11 [&::-webkit-search-cancel-button]:hidden`}
          />
          {q && (
            <button
              type="button"
              onClick={() => {
                onQ('');
                inputRef.current?.focus();
              }}
              aria-label="Borrar búsqueda"
              className={`${BOTON_REDONDO} absolute inset-y-0 right-0`}
            >
              <IconX />
            </button>
          )}
        </div>
        <select
          aria-label="Ordenar clientes"
          value={orden}
          onChange={(e) => onOrden(e.target.value as OrdenClientes)}
          className={`${CAMPO} !w-32 shrink-0 sm:!w-56`}
        >
          {ORDENES.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.texto}
            </option>
          ))}
        </select>
      </div>
      <Segmentado
        unaFilaEnMovil
        etiqueta="Tipo de cliente"
        valor={segmento}
        onCambiar={onSegmento}
        opciones={opciones}
      />
    </div>
  );
}
