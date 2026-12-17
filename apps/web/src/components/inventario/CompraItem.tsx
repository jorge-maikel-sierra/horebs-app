'use client';

import { formatFecha, formatPrecio } from '@/lib/formato';
import { BOTON_PRIMARIO, CAMPO } from './estilos';
import type { Compra, DetalleCompra, InsumoBasico } from './compras-tipos';

const ESTADO_TEXTO = {
  pendiente: 'Por procesar',
  procesado: 'Procesada',
  excluido: 'Excluida',
} as const;

const ESTADO_COLOR = {
  pendiente: 'text-[color:var(--pos-aviso)]',
  procesado: 'text-[color:var(--success-700)] dark:text-[color:var(--success-400)]',
  excluido: 'text-[color:var(--pos-secundario)]',
} as const;

function Linea({
  d,
  insumos,
  procesando,
  onVincular,
  onProcesar,
  onExcluir,
}: {
  d: DetalleCompra;
  insumos: InsumoBasico[];
  procesando: boolean;
  onVincular: (insumoId: string) => void;
  onProcesar: () => void;
  onExcluir: () => void;
}) {
  return (
    <li className="py-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 truncate font-semibold">{d.producto_comprado}</p>
        <p className="shrink-0 font-semibold tabular-nums">{formatPrecio(d.total_linea)}</p>
      </div>
      <p className="mt-0.5 text-xs text-[color:var(--pos-secundario)]">
        <span className="tabular-nums">
          {d.cantidad} {d.unidad_medida_compra} × {formatPrecio(d.valor_unitario)}
        </span>
        {d.insumo_nombre && <> · {d.insumo_nombre}</>}
        {' · '}
        <span className={`font-semibold ${ESTADO_COLOR[d.estado_procesado]}`}>{ESTADO_TEXTO[d.estado_procesado]}</span>
      </p>
      {d.estado_procesado === 'pendiente' && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {!d.insumo_id && (
            <select
              defaultValue=""
              onChange={(e) => onVincular(e.target.value)}
              aria-label={`Vincular ${d.producto_comprado} a un insumo`}
              className={`${CAMPO} h-9 basis-full`}
            >
              <option value="" disabled>
                Vincular a un insumo
              </option>
              {insumos.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.nombre}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            disabled={!d.insumo_id || procesando}
            onClick={onProcesar}
            className={`${BOTON_PRIMARIO} min-h-9 px-3`}
          >
            {procesando ? 'Procesando…' : 'Procesar'}
          </button>
          <button
            type="button"
            onClick={onExcluir}
            className="min-h-9 px-2 text-sm font-semibold text-[color:var(--pos-secundario)] underline"
          >
            Excluir
          </button>
        </div>
      )}
    </li>
  );
}

export default function CompraItem({
  compra: c,
  insumos,
  procesandoId,
  onVincular,
  onProcesar,
  onExcluir,
}: {
  compra: Compra;
  insumos: InsumoBasico[];
  procesandoId: string | null;
  onVincular: (detalleId: string, insumoId: string) => void;
  onProcesar: (detalleId: string) => void;
  onExcluir: (detalleId: string) => void;
}) {
  const pendientes = c.detalle.filter((d) => d.estado_procesado === 'pendiente').length;
  return (
    <li className="px-4 py-3.5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="min-w-0 truncate font-bold">{c.proveedor}</p>
        <p className="shrink-0 text-lg font-bold tabular-nums">{formatPrecio(c.subtotal + c.otros_cargos)}</p>
      </div>
      <p className="mt-0.5 text-xs text-[color:var(--pos-secundario)]">
        {formatFecha(c.fecha)}
        {c.numero_factura && ` · Fact. ${c.numero_factura}`}
        <span className="capitalize"> · {c.metodo_pago}</span>
        {c.categoria && ` · ${c.categoria}`}
        {c.otros_cargos > 0 && ` · incluye ${formatPrecio(c.otros_cargos)} de otros cargos`}
      </p>
      <details className="group mt-2" open={pendientes > 0}>
        <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-accent-ink">
          <span>
            {c.detalle.length} {c.detalle.length === 1 ? 'línea' : 'líneas'}
            {pendientes > 0 && (
              <span className="ml-2 rounded-full bg-[color:var(--pos-aviso-suave)] px-2 py-0.5 text-xs text-[color:var(--pos-aviso)]">
                {pendientes} por procesar
              </span>
            )}
          </span>
          <span aria-hidden="true" className="text-xs transition-transform group-open:rotate-180">▾</span>
        </summary>
        <ul className="divide-y divide-[color:var(--pos-borde)] text-sm">
          {c.detalle.map((d) => (
            <Linea
              key={d.id}
              d={d}
              insumos={insumos}
              procesando={procesandoId === d.id}
              onVincular={(insumoId) => onVincular(d.id, insumoId)}
              onProcesar={() => onProcesar(d.id)}
              onExcluir={() => onExcluir(d.id)}
            />
          ))}
        </ul>
      </details>
    </li>
  );
}
