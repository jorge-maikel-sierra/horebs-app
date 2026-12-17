'use client';

import type { ReactNode } from 'react';
import Sparkline from '@/components/informes/Sparkline';
import type { Delta } from '@/lib/informes-rango';

const PCT = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 1 });

function textoDelta(d: Delta): string {
  if (d.tipo === 'nuevo') return 'Nuevo';
  if (d.tipo === 'igual') return 'Igual';
  return `${d.tipo === 'sube' ? '+' : '−'}${PCT.format(d.pct)} %`;
}

function descripcionDelta(d: Delta, vs: string): string {
  if (d.tipo === 'nuevo') return `Sin ventas en ${vs}`;
  if (d.tipo === 'igual') return `Igual que ${vs}`;
  return `${PCT.format(d.pct)}% ${d.tipo === 'sube' ? 'más' : 'menos'} que ${vs}`;
}

/** Si subir es bueno (ventas) o malo (costo por conversión). */
export type SentidoDelta = 'mas_es_mejor' | 'menos_es_mejor';

// Escalas semánticas de globals.css, no los rojos y verdes de Tailwind:
// así "mejoró" y "empeoró" usan el mismo tono que el éxito y el error del sitio.
const VERDE = 'bg-exito-suave text-exito';
const ROJO = 'bg-peligro-suave text-peligro';

export function DeltaPill({
  delta,
  vs,
  sentido = 'mas_es_mejor',
}: {
  delta: Delta | null;
  vs: string;
  sentido?: SentidoDelta;
}) {
  if (!delta) return null;
  const subeEsBueno = sentido === 'mas_es_mejor';
  const estilo =
    delta.tipo === 'sube'
      ? subeEsBueno ? VERDE : ROJO
      : delta.tipo === 'baja'
        ? subeEsBueno ? ROJO : VERDE
        : 'bg-relleno text-tinta-2';
  return (
    <span
      title={descripcionDelta(delta, vs)}
      aria-label={descripcionDelta(delta, vs)}
      className={`inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-nota tabular-nums ${estilo}`}
    >
      {textoDelta(delta)}
    </span>
  );
}

export function HeroVentas({
  valor,
  periodo,
  delta,
  vs,
  serie,
  mejorDia,
  etiquetaNota = 'Mejor día',
}: {
  /** Texto o una cifra animada (`NumeroAnimado`). */
  valor: ReactNode;
  periodo: string;
  delta: Delta | null;
  vs: string;
  serie: number[];
  mejorDia?: string;
  /** Prefijo de la nota al pie del hero (por defecto "Mejor día"). */
  etiquetaNota?: string;
}) {
  return (
    <div className="relative flex h-full min-h-56 flex-col overflow-hidden rounded-tarjeta bg-superficie p-5 pb-24 sm:p-6 sm:pb-24">
      <div className="flex items-center justify-between gap-3">
        <p className="text-apoyo text-tinta-2">Ventas</p>
        <DeltaPill delta={delta} vs={vs} />
      </div>
      <p className="mt-1 text-titulo-grande [overflow-wrap:anywhere] tabular-nums sm:text-[2.75rem] sm:leading-tight">
        {valor}
      </p>
      <p className="mt-1 text-apoyo text-tinta-2">{periodo}</p>
      {mejorDia && (
        <p className="text-nota text-tinta-2">
          {etiquetaNota}: {mejorDia}
        </p>
      )}
      <Sparkline
        datos={serie}
        className="pointer-events-none absolute inset-x-0 bottom-0 h-20 w-full text-acento-tinta"
      />
    </div>
  );
}

export function TarjetaKpi({
  label,
  valor,
  detalle,
  delta,
  vs,
  serie,
  onClick,
  accion,
  sentido,
}: {
  label: string;
  valor: string;
  detalle?: string;
  delta?: Delta | null;
  vs?: string;
  serie?: number[];
  /** Si se pasa, la tarjeta es un botón que abre un detalle (modal). */
  onClick?: () => void;
  /** Pista visible del botón, ej. "Ver clientes". */
  accion?: string;
  sentido?: SentidoDelta;
}) {
  // Solo se levanta al pasar el puntero la que se puede tocar: en una cifra
  // de solo lectura el movimiento promete un clic que no existe.
  const tarjeta = (
    <div className={`relative ${onClick ? 'presionable' : ''} flex h-full min-w-0 flex-col justify-between overflow-hidden rounded-tarjeta bg-superficie p-4 sm:p-5`}>
      <div>
        <div className="flex items-start justify-between gap-2">
          <p className="text-nota text-tinta-2">{label}</p>
          <DeltaPill delta={delta ?? null} vs={vs ?? 'el período anterior'} sentido={sentido} />
        </div>
        <p className="mt-1 [overflow-wrap:anywhere] text-titulo-hoja tabular-nums">
          {valor}
        </p>
        {detalle && (
          <p className="mt-0.5 text-nota text-tinta-2">
            {detalle}
          </p>
        )}
        {onClick && accion && (
          <p className="mt-2 text-nota font-semibold text-acento-tinta">
            {accion}
          </p>
        )}
      </div>
      {serie && serie.length > 1 && (
        <Sparkline datos={serie} className={`mt-3 h-8 w-full text-tinta-2`} />
      )}
    </div>
  );

  if (!onClick) return tarjeta;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-haspopup="dialog"
      aria-label={`${label}: ${valor}. ${accion ?? 'Ver detalle'}`}
      className="block h-full w-full rounded-tarjeta text-left"
    >
      {tarjeta}
    </button>
  );
}

export function TiraDomicilio({
  valor,
  porcentaje,
}: {
  valor: string;
  porcentaje: number;
}) {
  const ancho = Math.min(100, Math.max(0, porcentaje));
  return (
    <div className="bg-superficie flex flex-col gap-3 rounded-tarjeta p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6 sm:p-5">
      <div className="flex items-center gap-3">
        <div className="min-w-0">
          <p className="text-nota text-tinta-2">
            Domicilio cobrado
          </p>
          <p className="[overflow-wrap:anywhere] text-titulo-hoja tabular-nums">
            {valor}
          </p>
        </div>
      </div>
      <div className="sm:w-1/2">
        <div className="flex items-baseline justify-between text-nota text-tinta-2">
          <span>Peso sobre las ventas</span>
          <span className="font-semibold text-tinta tabular-nums">
            {PCT.format(porcentaje)}%
          </span>
        </div>
        <div
          className="mt-1.5 h-2 overflow-hidden rounded-full bg-relleno"
          role="progressbar"
          aria-valuenow={Math.round(ancho)}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Domicilio como porcentaje de las ventas brutas"
        >
          <div
            className="h-full bg-tinta rounded-full"
            style={{ width: `${ancho}%` }}
          />
        </div>
      </div>
    </div>
  );
}
