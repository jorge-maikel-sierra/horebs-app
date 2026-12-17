'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { adminFetch } from '@/lib/admin-fetch';
import { formatPrecio, formatCantidad, type UnidadMedida } from '@/lib/formato';
import CargandoSkeleton from '@/components/CargandoSkeleton';
import EncabezadoInventario from '@/components/inventario/EncabezadoInventario';
import NivelInsumo from '@/components/inventario/NivelInsumo';
import type { Insumo } from '@/components/inventario/tipos';
import { LISTA, PAGINA } from '@/components/inventario/estilos';

type InsumoAlerta = {
  id: string;
  nombre: string;
  unidad_medida: UnidadMedida;
  stock_actual_g: number;
  stock_minimo_g: number;
};

type Reporte = {
  valorizacionTotal: number;
  insumosStockNegativo: InsumoAlerta[];
  insumosStockBajo: InsumoAlerta[];
  gastoComprasMesActual: number;
  gastoComprasMesAnterior: number;
  recetasSinCostear: number;
};

/** Un solo insumo con más de esta parte del total suele ser un stock mal cargado. */
const PESO_SOSPECHOSO = 0.5;
const TOP_VALOR = 5;

function Dato({ titulo, valor, nota }: { titulo: string; valor: string; nota?: string }) {
  return (
    <div>
      <dt className="text-sm text-[color:var(--pos-secundario)]">{titulo}</dt>
      <dd className="mt-0.5 text-xl font-bold tabular-nums">{valor}</dd>
      {nota && <dd className="text-xs text-[color:var(--pos-secundario)]">{nota}</dd>}
    </div>
  );
}

function FilaAlerta({ i, negativo }: { i: InsumoAlerta; negativo: boolean }) {
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 px-4 py-3">
      <p className="truncate font-bold">{i.nombre}</p>
      <p
        className={`text-right font-bold tabular-nums ${negativo ? 'text-[color:var(--pos-error)]' : 'text-[color:var(--pos-aviso)]'}`}
      >
        {formatCantidad(i.stock_actual_g, i.unidad_medida)}
      </p>
      <NivelInsumo stock={i.stock_actual_g} minimo={i.stock_minimo_g} />
      <p className="text-right text-xs text-[color:var(--pos-secundario)]">
        mínimo {formatCantidad(i.stock_minimo_g, i.unidad_medida)}
      </p>
    </li>
  );
}

export default function InventarioReportesPage() {
  const [reporte, setReporte] = useState<Reporte | null>(null);
  const [insumos, setInsumos] = useState<Insumo[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      adminFetch('/inventario/reportes').then((res) => {
        if (!res.ok) throw new Error('No se pudo cargar el reporte.');
        return res.json();
      }),
      adminFetch('/inventario/insumos').then((res) => (res.ok ? res.json() : [])),
    ])
      .then(([r, i]) => {
        setReporte(r);
        setInsumos(i);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Error desconocido.'))
      .finally(() => setCargando(false));
  }, []);

  const mayores = useMemo(
    () =>
      insumos
        .map((i) => ({ ...i, valor: Math.max(i.stock_actual_g, 0) * i.costo_unitario_g }))
        .sort((a, b) => b.valor - a.valor)
        .slice(0, TOP_VALOR),
    [insumos],
  );

  const total = reporte?.valorizacionTotal ?? 0;
  const sospechoso = total > 0 && mayores[0] ? mayores[0].valor / total > PESO_SOSPECHOSO : false;
  const variacionGasto =
    reporte && reporte.gastoComprasMesAnterior > 0
      ? ((reporte.gastoComprasMesActual - reporte.gastoComprasMesAnterior) /
          reporte.gastoComprasMesAnterior) *
        100
      : null;

  return (
    <div className={PAGINA}>
      <EncabezadoInventario descripcion="Cuánto vale lo que hay, cuánto se compra y qué hay que corregir." />

      {cargando && <CargandoSkeleton />}
      {error && <p role="alert" className="mt-6 text-sm text-[color:var(--pos-error)]">{error}</p>}

      {reporte && (
        <>
          <section
            aria-label="Resumen"
            className="mt-5 rounded-2xl border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] p-5"
          >
            <p className="text-sm text-[color:var(--pos-secundario)]">Valor del inventario</p>
            <p className="mt-1 text-4xl font-extrabold tracking-tight tabular-nums">
              {formatPrecio(reporte.valorizacionTotal)}
            </p>
            <p className="mt-1 text-xs text-[color:var(--pos-secundario)]">Stock actual × costo de cada insumo</p>
            <dl className="mt-5 grid grid-cols-2 gap-4 border-t border-[color:var(--pos-borde)] pt-4 sm:grid-cols-4">
              <Dato
                titulo="Compras del mes"
                valor={formatPrecio(reporte.gastoComprasMesActual)}
                nota={
                  variacionGasto === null
                    ? undefined
                    : `${variacionGasto >= 0 ? '+' : ''}${variacionGasto.toLocaleString('es-CO', { maximumFractionDigits: 0 })}% vs. mes anterior`
                }
              />
              <Dato titulo="Por reponer" valor={String(reporte.insumosStockBajo.length)} />
              <Dato
                titulo="Stock negativo"
                valor={String(reporte.insumosStockNegativo.length)}
                nota={reporte.insumosStockNegativo.length > 0 ? 'Corrígelos con un ajuste' : undefined}
              />
              <Dato titulo="Recetas sin costo" valor={String(reporte.recetasSinCostear)} />
            </dl>
          </section>

          {mayores.length > 0 && (
            <section className="mt-6" aria-label="Qué pesa más en el valor">
              <h2 className="mb-2 px-1 text-sm font-bold text-[color:var(--pos-secundario)]">
                Lo que más pesa en el valor
              </h2>
              {sospechoso && (
                <p className="mb-2 rounded-xl bg-[color:var(--pos-aviso-suave)] px-4 py-2.5 text-sm text-[color:var(--pos-aviso)]">
                  {mayores[0].nombre} es más de la mitad del total. Si el stock no es real, el valor del
                  inventario sale inflado: cuenta lo que hay y corrígelo con un ajuste.
                </p>
              )}
              <ul className={LISTA}>
                {mayores.map((i) => (
                  <li key={i.id} className="px-4 py-3">
                    <div className="flex items-baseline justify-between gap-3">
                      <p className="min-w-0 truncate font-bold">{i.nombre}</p>
                      <p className="shrink-0 font-bold tabular-nums">{formatPrecio(i.valor)}</p>
                    </div>
                    <div className="mt-1 flex items-center justify-between gap-3 text-xs text-[color:var(--pos-secundario)]">
                      <span className="tabular-nums">
                        {formatCantidad(i.stock_actual_g, i.unidad_medida)}
                      </span>
                      <span className="tabular-nums">
                        {total > 0 ? `${Math.round((i.valor / total) * 100)}% del total` : ''}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {reporte.insumosStockNegativo.length > 0 && (
            <section className="mt-6" aria-label="Stock negativo">
              <h2 className="mb-2 px-1 text-sm font-bold text-[color:var(--pos-error)]">
                Stock negativo ({reporte.insumosStockNegativo.length})
              </h2>
              <ul className={LISTA}>
                {reporte.insumosStockNegativo.map((i) => (
                  <FilaAlerta key={i.id} i={i} negativo />
                ))}
              </ul>
              <Link href="/admin/inventario" className="mt-2 inline-block px-1 text-sm font-semibold text-accent-ink underline">
                Ir a Insumos para ajustar
              </Link>
            </section>
          )}

          {reporte.insumosStockBajo.length > 0 && (
            <section className="mt-6" aria-label="Por reponer">
              <h2 className="mb-2 px-1 text-sm font-bold text-[color:var(--pos-secundario)]">
                Por reponer ({reporte.insumosStockBajo.length})
              </h2>
              <ul className={LISTA}>
                {reporte.insumosStockBajo.map((i) => (
                  <FilaAlerta key={i.id} i={i} negativo={false} />
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
