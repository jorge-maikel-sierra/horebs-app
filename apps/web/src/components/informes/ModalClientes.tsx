'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { formatPrecio } from '@/lib/formato';

export type ClienteLista = {
  id: string;
  nombre: string;
  telefono: string | null;
  pedidos: number;
  total: number;
  primera_compra: string;
};

export type ModoClientes = 'nuevos' | 'recurrentes';

const TEXTOS: Record<ModoClientes, { titulo: string; descripcion: string }> = {
  nuevos: {
    titulo: 'Clientes nuevos',
    descripcion: 'Hicieron su primera compra en este período',
  },
  recurrentes: {
    titulo: 'Clientes recurrentes',
    descripcion: 'Ya habían comprado antes de este período',
  },
};

// Las fechas del negocio se muestran siempre en hora de Bogotá.
const FECHA_COMPRA = new Intl.DateTimeFormat('es-CO', {
  day: 'numeric',
  month: 'short',
  timeZone: 'America/Bogota',
});

function normalizar(texto: string) {
  return texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}

function IconBuscar() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </svg>
  );
}

function IconCerrar() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

export default function ModalClientes({
  modo,
  clientes,
  total,
  periodo,
  onCerrar,
}: {
  modo: ModoClientes;
  clientes: ClienteLista[];
  total: number;
  periodo: string;
  onCerrar: () => void;
}) {
  const [busqueda, setBusqueda] = useState('');
  const dialogoRef = useRef<HTMLDivElement>(null);
  const textos = TEXTOS[modo];

  useEffect(() => {
    dialogoRef.current?.focus();
    const overflowPrevio = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') onCerrar();
    }
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflowPrevio;
    };
  }, [onCerrar]);

  const filtrados = useMemo(() => {
    const q = normalizar(busqueda.trim());
    if (!q) return clientes;
    return clientes.filter(
      (c) =>
        normalizar(c.nombre).includes(q) ||
        (c.telefono ?? '').includes(q.replace(/\s/g, '')),
    );
  }, [clientes, busqueda]);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-velo sm:items-center sm:p-4">
      <div className="absolute inset-0" onClick={onCerrar} />
      <div
        ref={dialogoRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-modal-clientes"
        className="animate-fade-up relative flex max-h-[85vh] w-full flex-col rounded-t-hoja pt-5 shadow-flota outline-none sm:max-w-md sm:rounded-tarjeta bg-superficie"
      >
        <span className="mx-auto mb-3 block h-1 w-10 shrink-0 rounded-full bg-linea-control sm:hidden" />

        <div className="flex items-start justify-between gap-3 px-5">
          <div className="min-w-0">
            <h2
              id="titulo-modal-clientes"
              className="text-titular text-tinta"
            >
              {textos.titulo}
              <span className="ml-2 text-apoyo font-semibold text-tinta-2 tabular-nums">
                {total}
              </span>
            </h2>
            <p className="mt-0.5 text-apoyo text-tinta-2">
              {textos.descripcion}
            </p>
            <p className="text-nota text-tinta-2 tabular-nums">
              {periodo}
            </p>
          </div>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar"
            className="presionable shrink-0 rounded-md p-1 text-tinta-2 hover:bg-relleno hover:text-tinta"
          >
            <IconCerrar />
          </button>
        </div>

        {clientes.length > 5 && (
          <label className="mx-5 mt-3 flex items-center gap-2 rounded-control px-3 text-tinta-2 focus-within:ring-2 bg-superficie">
            <IconBuscar />
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por nombre o teléfono"
              aria-label="Buscar cliente"
              className="h-10 min-w-0 flex-1 bg-transparent text-apoyo text-tinta outline-none placeholder:text-tinta-2"
            />
          </label>
        )}

        <ul className="mt-3 min-h-0 flex-1 divide-y divide-linea overflow-y-auto px-5 pb-2">
          {filtrados.length === 0 ? (
            <li className="py-8 text-center text-apoyo text-tinta-2">
              {clientes.length === 0
                ? 'Sin clientes en este período.'
                : 'Ningún cliente coincide con la búsqueda.'}
            </li>
          ) : (
            filtrados.map((c) => (
              <li key={c.id} className="flex items-center gap-3 py-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-acento-suave text-apoyo font-semibold text-acento-tinta">
                  {(c.nombre.trim().charAt(0) || '?').toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-apoyo font-semibold text-tinta">
                    {c.nombre}
                  </p>
                  <p className="truncate text-nota text-tinta-2">
                    {c.telefono ?? 'Sin teléfono'}
                    {modo === 'nuevos' &&
                      ` · Primera compra ${FECHA_COMPRA.format(new Date(c.primera_compra)).replace(/\./g, '')}`}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-apoyo font-semibold text-tinta tabular-nums">
                    {formatPrecio(c.total)}
                  </p>
                  <p className="text-nota text-tinta-2">
                    {c.pedidos} pedido{c.pedidos === 1 ? '' : 's'}
                  </p>
                </div>
              </li>
            ))
          )}
        </ul>

        <p className="border-t border-linea px-5 py-3 text-nota text-tinta-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          {clientes.length < total
            ? `Mostrando ${clientes.length} de ${total}${modo === 'nuevos' ? ' (los más recientes)' : ' (los de mayor gasto)'}.`
            : `${total} cliente${total === 1 ? '' : 's'} en el período.`}
        </p>
      </div>
    </div>,
    document.body,
  );
}
