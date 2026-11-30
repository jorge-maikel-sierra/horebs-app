'use client';

import { useState } from 'react';
import { pesos, veces } from '@/components/google-ads/google-ads.tipos';
import Panel from '@/components/informes/Panel';
import { formatPrecio } from '@/lib/formato';
import type { CampanaUnificada } from '@/lib/marketing-resumen';

const CANALES = ['Todos', 'Meta', 'Google', 'Propia'] as const;
const ORDENES = {
  inversion: { etiqueta: 'Mayor inversión', valor: (c: CampanaUnificada) => c.inversion },
  ventas: { etiqueta: 'Más ventas', valor: (c: CampanaUnificada) => c.ventas },
  retorno: { etiqueta: 'Mejor retorno', valor: (c: CampanaUnificada) => c.retorno },
  pedidos: { etiqueta: 'Más pedidos', valor: (c: CampanaUnificada) => c.pedidos },
};
type Orden = keyof typeof ORDENES;

const COLUMNAS: [string, (c: CampanaUnificada) => string][] = [
  ['Inversión', (c) => formatPrecio(c.inversion)],
  ['Pedidos', (c) => (c.pedidos === null ? '—' : String(c.pedidos))],
  ['Ventas', (c) => pesos(c.ventas)],
  ['Costo por pedido', (c) => pesos(c.costoPorPedido)],
  ['Retorno', (c) => veces(c.retorno)],
];

export default function SeccionCampanasTodas({ campanas }: { campanas: CampanaUnificada[] }) {
  const [canal, setCanal] = useState<(typeof CANALES)[number]>('Todos');
  const [orden, setOrden] = useState<Orden>('inversion');
  const { valor } = ORDENES[orden];
  // Sin dato va al final: no es lo mismo que cero.
  const filas = campanas
    .filter((c) => canal === 'Todos' || c.canal === canal)
    .sort((a, b) => (valor(b) ?? -1) - (valor(a) ?? -1));

  return (
    <div className="mt-5">
      <Panel titulo="Todas las campañas" subtitulo="Meta, Google y propias en una sola lista">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div role="group" aria-label="Filtrar por canal" className="flex flex-wrap gap-2">
            {CANALES.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={canal === c}
                onClick={() => setCanal(c)}
                className={`btn-press h-11 rounded-full px-4 text-sm font-semibold ${
                  canal === c
                    ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900'
                    : 'border border-zinc-300 text-zinc-700 dark:border-zinc-700 dark:text-zinc-300'
                }`}
              >
                {c === 'Propia' ? 'Propias' : c}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
            Ordenar
            <select
              value={orden}
              onChange={(e) => setOrden(e.target.value as Orden)}
              className="h-11 rounded-xl border border-zinc-300 bg-white px-3 text-sm font-semibold text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
            >
              {Object.entries(ORDENES).map(([k, o]) => (
                <option key={k} value={k}>{o.etiqueta}</option>
              ))}
            </select>
          </label>
        </div>
        {filas.length === 0 ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">No hay campañas de este canal en el período.</p>
        ) : (
          <div className="overflow-x-auto">
            {/* En teléfono cada fila se apila como ficha: sin scroll lateral. */}
            <table className="w-full text-sm">
              <thead className="hidden @3xl:table-header-group">
                <tr className="border-b border-zinc-200 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                  <th scope="col" className="py-2 pr-3 text-left font-semibold">Campaña</th>
                  {COLUMNAS.map(([n]) => (
                    <th key={n} scope="col" className="px-3 py-2 text-right font-semibold">{n}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filas.map((c) => (
                  <tr key={c.clave} className="grid grid-cols-2 gap-x-4 gap-y-1 border-b border-zinc-100 py-3 last:border-0 @3xl:table-row dark:border-zinc-800/70">
                    <th scope="row" className="col-span-2 text-left @3xl:py-3 @3xl:pr-3">
                      <span className="font-semibold [overflow-wrap:anywhere] text-zinc-900 dark:text-zinc-50">{c.nombre}</span>
                      <span className="block text-xs font-normal text-zinc-500 dark:text-zinc-400">{c.canal} · {c.nota}</span>
                    </th>
                    {COLUMNAS.map(([n, texto]) => (
                      <td key={n} className="font-semibold text-zinc-900 tabular-nums @3xl:px-3 @3xl:py-3 @3xl:text-right dark:text-zinc-50">
                        <span className="block text-xs font-normal text-zinc-500 @3xl:hidden dark:text-zinc-400">{n}</span>
                        {texto(c)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-3 text-xs text-zinc-500 dark:text-zinc-400">
          Google aún no atribuye pedidos campaña por campaña, por eso sus ventas salen en —. Las propias aparecen si
          se enviaron dentro del período y suman todo lo que trajeron.
        </p>
      </Panel>
    </div>
  );
}
