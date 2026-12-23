'use client';

import { useState } from 'react';
import { formatPrecio } from '@/lib/formato';
import {
  pesos,
  veces,
  type CohorteCampana,
  type Cohortes,
  type MetricasCohorte,
} from '@/components/anuncios/anuncios.tipos';

const VENTANAS = [30, 60, 90] as const;

// Rampa secuencial de un solo tono (azul validado de la guía de dataviz):
// en claro el cero se funde con el blanco; en oscuro, con el fondo oscuro.
// El texto cambia de tinta donde el fondo lo pide para mantener contraste.
const ESCALA = [
  'bg-[#cde2fb] text-sobre-sol dark:bg-[#0d366b] dark:text-white',
  'bg-[#9ec5f4] text-sobre-sol dark:bg-[#184f95] dark:text-white',
  'bg-[#6da7ec] text-sobre-sol dark:bg-[#2a78d6] dark:text-white',
  'bg-[#2a78d6] text-white dark:bg-[#6da7ec] dark:text-sobre-sol',
  'bg-[#184f95] text-white dark:bg-[#b7d3f6] dark:text-sobre-sol',
];

type Vista = 'campana' | 'mes';

function pctRecompra(m: MetricasCohorte, dias: number): number | null {
  return m.recompra.find((r) => r.dias === dias)?.pct ?? null;
}

function nombreMes(mes: string): string {
  const [a, m] = mes.split('-').map(Number);
  if (!a || !m) return mes;
  const texto = new Intl.DateTimeFormat('es-CO', { month: 'short', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(Date.UTC(a, m - 1, 1)),
  );
  return texto.replace('.', '').replace(' de ', ' ');
}

function Calor({ pct, max, dias }: { pct: number | null; max: number; dias: number }) {
  if (pct === null) {
    return (
      <span
        title={`Todavía no cumplen ${dias} días desde su primera compra`}
        className="flex h-10 items-center justify-center rounded-control bg-fondo text-nota text-tinta-2"
      >
        —
      </span>
    );
  }
  const paso = max > 0 ? Math.min(ESCALA.length - 1, Math.floor((pct / max) * (ESCALA.length - 0.001))) : 0;
  return (
    <span className={`flex h-10 items-center justify-center rounded-control text-apoyo font-semibold tabular-nums ${ESCALA[paso]}`}>
      {pct}%
    </span>
  );
}

function CeldaCalor(props: { pct: number | null; max: number; dias: number }) {
  return (
    <td className="p-1">
      <Calor {...props} />
    </td>
  );
}

type Fila = { clave: string; titulo: string; m: MetricasCohorte; campana?: CohorteCampana };

const TH = 'px-3 py-2 text-right text-nota font-semibold text-tinta-2';
const TD = 'px-3 py-2 text-right text-apoyo tabular-nums text-tinta';

function maximoRecompra(filas: Fila[]): number {
  return Math.max(0, ...filas.flatMap((f) => VENTANAS.map((d) => pctRecompra(f.m, d) ?? 0)));
}

/**
 * Teléfono: una tarjeta por fila. La tabla de 9 a 12 columnas obligaba a
 * deslizar de lado y a recordar a qué fila pertenecía cada celda.
 */
function TarjetasCohortes({ filas }: { filas: Fila[] }) {
  const max = maximoRecompra(filas);
  return (
    <ul className="space-y-3 @xl:hidden">
      {filas.map((f) => {
        const datos: [string, string][] = [
          ['Días a la 2.ª', f.m.dias_a_segunda === null ? '—' : String(f.m.dias_a_segunda)],
          ['Pedidos por cliente', f.m.pedidos_por_cliente === null ? '—' : String(f.m.pedidos_por_cliente)],
          ['Han pagado', formatPrecio(f.m.valor)],
          ...(f.campana
            ? ([
                ['Gasto', formatPrecio(f.campana.gasto)],
                ['Costo por cliente', pesos(f.campana.costo_por_cliente_nuevo)],
                ['Pagado ÷ gasto', veces(f.campana.valor_sobre_gasto)],
              ] as [string, string][])
            : []),
        ];
        return (
          <li key={f.clave} className="bg-superficie rounded-tarjeta p-4">
            <div className="flex items-start justify-between gap-3">
              <p className="line-clamp-2 text-apoyo font-semibold [overflow-wrap:anywhere] text-tinta">
                {f.titulo}
              </p>
              <p className="shrink-0 text-right">
                <span className="block text-titular leading-none text-tinta tabular-nums">
                  {f.m.clientes}
                </span>
                <span className="text-nota text-tinta-2">clientes</span>
              </p>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-1.5">
              {VENTANAS.map((d) => (
                <div key={d}>
                  <Calor dias={d} pct={pctRecompra(f.m, d)} max={max} />
                  <p className="mt-1 text-center text-nota text-tinta-2">{d} días</p>
                </div>
              ))}
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-linea pt-3">
              {datos.map(([e, v]) => (
                <div key={e} className="flex min-w-0 flex-col-reverse">
                  <dt className="text-nota text-tinta-2">{e}</dt>
                  <dd className="text-apoyo font-semibold text-tinta tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
          </li>
        );
      })}
    </ul>
  );
}

function TablaCohortes({ filas, conCampana }: { filas: Fila[]; conCampana: boolean }) {
  const max = maximoRecompra(filas);
  return (
    <div className="hidden overflow-x-auto rounded-tarjeta @xl:block bg-superficie">
      <table className={`w-full border-collapse ${conCampana ? 'min-w-[60rem]' : 'min-w-[44rem]'}`}>
        <thead>
          <tr className="border-b border-linea bg-fondo">
            <th scope="col" className="sticky left-0 z-10 bg-fondo px-4 py-2 text-left text-nota font-semibold text-tinta-2">
              {conCampana ? 'Campaña' : 'Primera compra'}
            </th>
            <th scope="col" className={TH}>Clientes</th>
            {VENTANAS.map((d) => (
              <th key={d} scope="col" className="w-20 px-1 py-2 text-center text-nota font-semibold text-tinta-2">
                {d} días
              </th>
            ))}
            <th scope="col" className={TH}>Días a la 2.ª</th>
            <th scope="col" className={TH}>Pedidos por cliente</th>
            <th scope="col" className={TH}>Han pagado</th>
            {conCampana && (
              <>
                <th scope="col" className={TH}>Gasto</th>
                <th scope="col" className={TH}>Costo por cliente</th>
                <th scope="col" className={TH}>Pagado ÷ gasto</th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {filas.map((f) => (
            <tr key={f.clave} className="border-b border-linea last:border-0">
              <th
                scope="row"
                title={f.titulo}
                className="sticky left-0 z-10 bg-superficie px-4 py-2 text-left text-apoyo font-semibold text-tinta shadow-[1px_0_0_var(--linea)]"
              >
                <div className="max-w-[13rem] truncate">{f.titulo}</div>
              </th>
              <td className={`${TD} font-semibold text-tinta`}>{f.m.clientes}</td>
              {VENTANAS.map((d) => (
                <CeldaCalor key={d} dias={d} pct={pctRecompra(f.m, d)} max={max} />
              ))}
              <td className={TD}>{f.m.dias_a_segunda ?? '—'}</td>
              <td className={TD}>{f.m.pedidos_por_cliente ?? '—'}</td>
              <td className={TD}>{formatPrecio(f.m.valor)}</td>
              {f.campana && (
                <>
                  <td className={TD}>{formatPrecio(f.campana.gasto)}</td>
                  <td className={TD}>{pesos(f.campana.costo_por_cliente_nuevo)}</td>
                  <td className={`${TD} font-semibold text-tinta`}>{veces(f.campana.valor_sobre_gasto)}</td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Leyenda() {
  return (
    <div className="flex items-center gap-2 text-nota text-tinta-2" aria-hidden="true">
      <span>Menos vuelven</span>
      <span className="flex gap-0.5">
        {ESCALA.map((c) => (
          <span key={c} className={`h-3 w-5 rounded-sm ${c.split(' ').filter((x) => x.includes('bg-')).join(' ')}`} />
        ))}
      </span>
      <span>Más vuelven</span>
    </div>
  );
}

export default function SeccionClientes({ datos }: { datos: Cohortes }) {
  const [vista, setVista] = useState<Vista>(datos.por_campana.length > 0 ? 'campana' : 'mes');
  const ligados = datos.clientes_nuevos > 0 ? Math.round((datos.clientes_atribuidos / datos.clientes_nuevos) * 100) : 0;

  const filas: Fila[] =
    vista === 'campana'
      ? datos.por_campana.map((c) => ({ clave: c.campana_id, titulo: c.nombre, m: c, campana: c }))
      : datos.por_mes.map((m) => ({ clave: m.mes, titulo: nombreMes(m.mes), m }));

  return (
    <div className="mt-5">
      <div className="grid gap-3 @2xl:grid-cols-[1fr_auto] @2xl:items-end">
        <dl className="grid grid-cols-2 gap-3 @2xl:flex @2xl:gap-8">
          <div className="flex flex-col-reverse">
            <dt className="text-nota text-tinta-2">Clientes nuevos</dt>
            <dd className="text-titulo-grande text-tinta tabular-nums">
              {datos.clientes_nuevos}
            </dd>
          </div>
          <div className="flex flex-col-reverse">
            <dt className="text-nota text-tinta-2">
              Ligados a una campaña ({datos.clientes_atribuidos})
            </dt>
            <dd className="text-titulo-grande text-acento-tinta tabular-nums">{ligados}%</dd>
          </div>
        </dl>
        <div role="radiogroup" aria-label="Agrupar clientes por" className="flex justify-self-start rounded-full bg-relleno p-1 @2xl:justify-self-end">
          {(
            [
              ['campana', 'Por campaña'],
              ['mes', 'Por mes'],
            ] as const
          ).map(([clave, texto]) => (
            <button
              key={clave}
              type="button"
              role="radio"
              aria-checked={vista === clave}
              onClick={() => setVista(clave)}
              className={`h-10 rounded-full px-4 text-apoyo whitespace-nowrap transition-colors ${
                vista === clave
                  ? 'bg-pastilla font-semibold text-tinta shadow-(--sombra-pastilla)'
                  : 'text-tinta-2 hover:text-tinta'
              }`}
            >
              {texto}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-titular text-tinta">¿Cuántos vuelven a comprar?</h2>
        <Leyenda />
      </div>

      {filas.length === 0 ? (
        <p className="rounded-tarjeta bg-superficie p-8 text-center text-apoyo text-tinta-2">
          {vista === 'campana'
            ? 'Todavía no hay clientes nuevos ligados a una campaña en este rango.'
            : 'Todavía no hay clientes con primera compra en este rango.'}
        </p>
      ) : (
        <>
          <TarjetasCohortes filas={filas} />
          <TablaCohortes key={vista} filas={filas} conCampana={vista === 'campana'} />
        </>
      )}

      <p className="mt-3 text-nota text-tinta-2">
        El porcentaje de cada columna solo cuenta a los clientes que ya cumplieron esos días desde su primera compra
        (— si ninguno los cumple). Los pedidos de WooCommerce no están en la plataforma: la primera compra es la primera
        desde {datos.primera_compra_desde ?? 'el inicio'}.
      </p>
    </div>
  );
}
