'use client';

import { useMemo, useState, type KeyboardEvent } from 'react';
import Segmentado from '@/components/formulario/Segmentado';
import { IconBandeja, IconBuscar, InsigniaCanal } from './iconos';
import {
  ETIQUETA_CANAL,
  ETIQUETA_ETAPA,
  PASOS_ETAPA,
  type Canal,
  type Conversacion,
  type FiltroVista,
} from './tipos';
import {
  filtrarConversaciones,
  nombreCliente,
  ordenarConversaciones,
  resumir,
  tiempoRelativo,
} from './utilidades';

const CANALES: Canal[] = ['whatsapp', 'messenger', 'instagram'];

type Props = {
  conversaciones: Conversacion[];
  cargando: boolean;
  seleccionadoId: string | null;
  ahora: number;
  onSeleccionar: (id: string) => void;
};

function Pasos({ etapa }: { etapa: Conversacion['seguimiento_etapa'] }) {
  const hechos = PASOS_ETAPA[etapa];
  return (
    <span className="inline-flex items-center gap-1" aria-hidden="true">
      {[1, 2].map((paso) => (
        <span
          key={paso}
          className={`h-1.5 w-1.5 rounded-full ${
            paso <= hechos
              ? 'bg-tinta-2'
              : 'bg-linea-control'
          }`}
        />
      ))}
    </span>
  );
}

function Fila({
  c,
  activa,
  ahora,
  onSeleccionar,
}: {
  c: Conversacion;
  activa: boolean;
  ahora: number;
  onSeleccionar: (id: string) => void;
}) {
  const derivada = c.estado === 'derivado';
  return (
    <li>
      <button
        type="button"
        data-fila
        aria-current={activa ? 'true' : undefined}
        onClick={() => onSeleccionar(c.id)}
        className={`relative grid min-h-[4.25rem] w-full grid-cols-[auto_1fr_auto] items-center gap-3 px-3 py-2.5 text-left transition-colors ${
          activa
            ? 'bg-acento-suave'
            : 'hover:bg-relleno'
        }`}
      >
        <InsigniaCanal canal={c.canal} />
        <span className="min-w-0">
          <span className="block truncate text-apoyo font-semibold text-tinta">
            {nombreCliente(c)}
          </span>
          <span className="mt-1 flex items-center gap-2 text-nota text-tinta-2">
            {derivada ? (
              <span className="font-semibold text-acento-tinta">Espera al equipo</span>
            ) : (
              <>
                <Pasos etapa={c.seguimiento_etapa} />
                <span className="truncate">
                  {ETIQUETA_ETAPA[c.seguimiento_etapa]}
                </span>
              </>
            )}
          </span>
        </span>
        <time
          dateTime={c.ultima_interaccion}
          className="self-start pt-0.5 text-nota whitespace-nowrap text-tinta-2"
        >
          {tiempoRelativo(c.ultima_interaccion, ahora)}
        </time>
        <span className="sr-only">
          {ETIQUETA_CANAL[c.canal]}
          {derivada ? ', espera al equipo' : ', atiende el bot'}
        </span>
      </button>
    </li>
  );
}

function Seccion({
  titulo,
  cantidad,
  children,
}: {
  titulo: string;
  cantidad: number;
  children: React.ReactNode;
}) {
  return (
    <section aria-label={titulo}>
      <h3 className="sticky top-0 z-10 flex items-center justify-between bg-fondo px-4 py-1.5 text-nota font-semibold text-tinta-2">
        {titulo}
        <span>{cantidad}</span>
      </h3>
      <ul className="divide-y divide-linea">
        {children}
      </ul>
    </section>
  );
}

export default function ListaConversaciones({
  conversaciones,
  cargando,
  seleccionadoId,
  ahora,
  onSeleccionar,
}: Props) {
  const [vista, setVista] = useState<FiltroVista>('por_atender');
  const [canales, setCanales] = useState<ReadonlySet<Canal>>(new Set());
  const [busqueda, setBusqueda] = useState('');

  const resumen = useMemo(() => resumir(conversaciones), [conversaciones]);
  const visibles = useMemo(
    () =>
      ordenarConversaciones(
        filtrarConversaciones(conversaciones, vista, canales, busqueda),
      ),
    [conversaciones, vista, canales, busqueda],
  );
  const porAtender = visibles.filter((c) => c.estado === 'derivado');
  const conBot = visibles.filter((c) => c.estado === 'bot');

  const vistas: { id: FiltroVista; etiqueta: string; cantidad: number }[] = [
    { id: 'por_atender', etiqueta: 'Por atender', cantidad: resumen.porAtender },
    { id: 'todas', etiqueta: 'Todas', cantidad: resumen.total },
    { id: 'bot', etiqueta: 'Con el bot', cantidad: resumen.conBot },
  ];

  function alternarCanal(canal: Canal) {
    setCanales((actual) => {
      const siguiente = new Set(actual);
      if (siguiente.has(canal)) siguiente.delete(canal);
      else siguiente.add(canal);
      return siguiente;
    });
  }

  // Flechas arriba/abajo recorren la lista sin salir del teclado.
  function alTeclear(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const filas = Array.from(
      e.currentTarget.querySelectorAll<HTMLButtonElement>('button[data-fila]'),
    );
    const actual = filas.indexOf(document.activeElement as HTMLButtonElement);
    if (actual === -1) return;
    e.preventDefault();
    const destino = e.key === 'ArrowDown' ? actual + 1 : actual - 1;
    filas[Math.min(filas.length - 1, Math.max(0, destino))]?.focus();
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="space-y-2 border-b border-linea p-2.5">
        <div className="flex items-center gap-1.5">
          <div className="relative min-w-0 flex-1">
            <label htmlFor="buscar-conversacion" className="sr-only">
              Buscar conversación por teléfono o número
            </label>
            <IconBuscar className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-tinta-2" />
            <input
              id="buscar-conversacion"
              type="search"
              inputMode="search"
              autoComplete="off"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por teléfono"
              className="h-11 w-full rounded-control bg-superficie pr-3 pl-9 ring-1 ring-linea-control ring-inset text-base text-tinta placeholder:text-tinta-2 sm:text-apoyo"
            />
          </div>
          <div role="group" aria-label="Canal" className="flex shrink-0 gap-1">
            {CANALES.map((canal) => {
              const activo = canales.has(canal);
              return (
                <button
                  key={canal}
                  type="button"
                  aria-pressed={activo}
                  aria-label={ETIQUETA_CANAL[canal]}
                  title={ETIQUETA_CANAL[canal]}
                  onClick={() => alternarCanal(canal)}
                  className={`inline-flex h-11 w-9 items-center justify-center rounded-full border-2 transition-[opacity,border-color] ${
                    activo
                      ? 'border-acento-tinta'
                      : canales.size > 0
                        ? 'border-transparent opacity-40 hover:opacity-70'
                        : 'border-transparent'
                  }`}
                >
                  <InsigniaCanal canal={canal} tamano="sm" />
                </button>
              );
            })}
          </div>
        </div>

        <Segmentado
          compacto
          unaFilaEnMovil
          etiqueta="Vista"
          valor={vista}
          onCambiar={setVista}
          opciones={vistas.map((v) => ({ valor: v.id, texto: v.etiqueta, conteo: v.cantidad }))}
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto" onKeyDown={alTeclear}>
        {cargando ? (
          <div className="space-y-px" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-3">
                <div className="esqueleto h-10 w-10 rounded-full" />
                <div className="flex-1 space-y-2">
                  <div className="esqueleto h-3.5 w-2/3" />
                  <div className="esqueleto h-3 w-1/2" />
                </div>
              </div>
            ))}
          </div>
        ) : visibles.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2 p-8 text-center">
            <IconBandeja className="h-9 w-9 text-tinta-2" />
            <p className="font-semibold text-tinta">
              {vista === 'por_atender' && !busqueda && canales.size === 0
                ? 'Todo al día'
                : 'Sin resultados'}
            </p>
            <p className="max-w-[16rem] text-apoyo text-tinta-2">
              {vista === 'por_atender' && !busqueda && canales.size === 0
                ? 'Ningún cliente está esperando al equipo. El bot atiende al resto.'
                : 'Prueba con otra vista, otro canal o borra la búsqueda.'}
            </p>
          </div>
        ) : vista === 'todas' && porAtender.length > 0 && conBot.length > 0 ? (
          <>
            <Seccion titulo="Esperan al equipo" cantidad={porAtender.length}>
              {porAtender.map((c) => (
                <Fila
                  key={c.id}
                  c={c}
                  activa={c.id === seleccionadoId}
                  ahora={ahora}
                  onSeleccionar={onSeleccionar}
                />
              ))}
            </Seccion>
            <Seccion titulo="Atiende el bot" cantidad={conBot.length}>
              {conBot.map((c) => (
                <Fila
                  key={c.id}
                  c={c}
                  activa={c.id === seleccionadoId}
                  ahora={ahora}
                  onSeleccionar={onSeleccionar}
                />
              ))}
            </Seccion>
          </>
        ) : (
          <ul className="divide-y divide-linea">
            {visibles.map((c) => (
              <Fila
                key={c.id}
                c={c}
                activa={c.id === seleccionadoId}
                ahora={ahora}
                onSeleccionar={onSeleccionar}
              />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
