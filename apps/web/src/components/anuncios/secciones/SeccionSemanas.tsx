'use client';

import { useState } from 'react';
import { formatPrecio } from '@/lib/formato';
import { tocar } from '@/lib/retroalimentacion';
import {
  fechaCorta,
  pesos,
  type AnuncioSemana,
  type EtapasSemana,
  type Semana,
  type TableroSemanal,
} from '@/components/anuncios/anuncios.tipos';

const PASOS: { clave: keyof Omit<EtapasSemana, 'ventas'>; etiqueta: string }[] = [
  { clave: 'chats', etiqueta: 'Chats' },
  { clave: 'carritos', etiqueta: 'Carrito' },
  { clave: 'pedidos', etiqueta: 'Pedido' },
  { clave: 'entregados', etiqueta: 'Entregado' },
];

const NOMBRE_CANAL: Record<string, string> = {
  whatsapp: 'WhatsApp',
  messenger: 'Messenger',
  instagram: 'Instagram',
};

const nombreCanal = (c: string) => NOMBRE_CANAL[c] ?? c;

function pct(parte: number, todo: number): string {
  return todo > 0 ? `${Math.round((parte / todo) * 100)}%` : '—';
}

function rango(s: Semana): string {
  return `${fechaCorta(s.inicio)} – ${fechaCorta(s.fin)}`;
}

/** Diferencia con la semana anterior: "+3" / "−2" / "igual". */
function Cambio({ ahora, antes }: { ahora: number; antes: number | undefined }) {
  if (antes === undefined) return null;
  const d = ahora - antes;
  const texto = d === 0 ? 'igual' : `${d > 0 ? '+' : '−'}${Math.abs(d)}`;
  const color =
    d > 0 ? 'text-green-700 dark:text-green-500' : d < 0 ? 'text-red-600 dark:text-red-400' : 'text-zinc-500 dark:text-zinc-400';
  return <span className={`text-xs font-semibold tabular-nums ${color}`}>{texto} vs. semana anterior</span>;
}

function Embudo({ e, anterior }: { e: EtapasSemana; anterior?: EtapasSemana }) {
  const max = Math.max(1, e.chats);
  return (
    <ol className="vidrio grid gap-4 rounded-2xl border border-zinc-200 p-4 sm:p-5 dark:border-zinc-800">
      {PASOS.map((p, i) => {
        const valor = e[p.clave];
        const previo = i === 0 ? null : e[PASOS[i - 1].clave];
        return (
          <li key={p.clave}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3">
              <span className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">{p.etiqueta}</span>
              <span className="flex items-baseline gap-2">
                {previo !== null && (
                  <span className="text-xs text-zinc-500 dark:text-zinc-400">{pct(valor, previo)} del paso anterior</span>
                )}
                <span className="text-2xl font-extrabold text-zinc-900 tabular-nums dark:text-zinc-50">{valor}</span>
              </span>
            </div>
            <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
              <div
                className="btn-gradient h-full rounded-full transition-[width] duration-700"
                style={{ width: `${Math.max(valor > 0 ? 2 : 0, (valor / max) * 100)}%` }}
              />
            </div>
            <div className="mt-1">
              <Cambio ahora={valor} antes={anterior?.[p.clave]} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function Cifra({ etiqueta, valor, nota }: { etiqueta: string; valor: string; nota?: string }) {
  return (
    <div className="vidrio rounded-2xl border border-zinc-200 p-4 dark:border-zinc-800">
      <p className="text-xs text-zinc-500 dark:text-zinc-400">{etiqueta}</p>
      <p className="mt-1 text-2xl font-extrabold text-zinc-900 tabular-nums dark:text-zinc-50">{valor}</p>
      {nota && <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{nota}</p>}
    </div>
  );
}

function FilaEtapas({ e }: { e: EtapasSemana }) {
  return (
    <>
      <td className="px-3 py-2.5 text-right tabular-nums">{e.chats}</td>
      <td className="px-3 py-2.5 text-right tabular-nums">{e.carritos}</td>
      <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-zinc-900 dark:text-zinc-50">{e.pedidos}</td>
      <td className="px-3 py-2.5 text-right tabular-nums">{e.entregados}</td>
      <td className="px-3 py-2.5 text-right tabular-nums">{pct(e.pedidos, e.chats)}</td>
      <td className="px-3 py-2.5 text-right tabular-nums">{formatPrecio(e.ventas)}</td>
    </>
  );
}

const ENCABEZADOS = ['Chats', 'Carrito', 'Pedido', 'Entregado', 'Chat a pedido', 'Ventas'];

function Encabezado({ primera, extra = [] }: { primera: string; extra?: string[] }) {
  return (
    <thead>
      <tr className="border-b border-zinc-200 bg-zinc-50 text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
        <th scope="col" className="px-4 py-2 text-left font-semibold">
          {primera}
        </th>
        {[...ENCABEZADOS, ...extra].map((h) => (
          <th key={h} scope="col" className="px-3 py-2 text-right font-semibold whitespace-nowrap">
            {h}
          </th>
        ))}
      </tr>
    </thead>
  );
}

const FILA = 'border-b border-zinc-100 text-zinc-700 last:border-0 dark:border-zinc-800/70 dark:text-zinc-300';
const TABLA = 'vidrio overflow-x-auto rounded-2xl border border-zinc-200 dark:border-zinc-800';

function TablaCanales({ s }: { s: Semana }) {
  if (s.canales.length === 0) return null;
  return (
    <div className={TABLA}>
      <table className="w-full min-w-[40rem] border-collapse text-sm">
        <Encabezado primera="Canal" />
        <tbody>
          {s.canales.map((c) => (
            <tr key={c.canal} className={FILA}>
              <th scope="row" className="px-4 py-2.5 text-left font-semibold text-zinc-900 dark:text-zinc-50">
                {nombreCanal(c.canal)}
              </th>
              <FilaEtapas e={c} />
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TablaAnuncios({ anuncios }: { anuncios: AnuncioSemana[] }) {
  if (anuncios.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
        Ningún chat llegó por un anuncio esta semana.
      </p>
    );
  }
  return (
    <div className={TABLA}>
      <table className="w-full min-w-[60rem] border-collapse text-sm">
        <Encabezado primera="Anuncio" extra={['Gasto', 'Costo por pedido']} />
        <tbody>
          {anuncios.map((a) => (
            <tr key={a.anuncio_id} className={FILA}>
              <th scope="row" className="px-4 py-2.5 text-left font-semibold text-zinc-900 dark:text-zinc-50" title={a.nombre}>
                <div className="max-w-[16rem] truncate">{a.nombre}</div>
                <div className="text-xs font-normal text-zinc-500 dark:text-zinc-400">
                  {a.canales.length > 0 ? a.canales.map(nombreCanal).join(' · ') : 'Sin chats'}
                </div>
              </th>
              <FilaEtapas e={a} />
              <td className="px-3 py-2.5 text-right tabular-nums">{a.gasto > 0 ? formatPrecio(a.gasto) : '—'}</td>
              <td className="px-3 py-2.5 text-right tabular-nums">{pesos(a.costo_por_pedido)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TablaTendencia({ semanas, activa, onElegir }: { semanas: Semana[]; activa: number; onElegir: (i: number) => void }) {
  return (
    <div className={TABLA}>
      <table className="w-full min-w-[44rem] border-collapse text-sm">
        <Encabezado primera="Semana" extra={['Gasto']} />
        <tbody>
          {semanas.map((s, i) => (
            <tr
              key={s.inicio}
              className={`${FILA} cursor-pointer transition-colors hover:bg-zinc-50 dark:hover:bg-zinc-900 ${
                i === activa ? 'bg-zinc-50 dark:bg-zinc-900' : ''
              }`}
              onClick={() => onElegir(i)}
            >
              <th scope="row" className="px-4 py-2.5 text-left font-semibold whitespace-nowrap text-zinc-900 dark:text-zinc-50">
                {rango(s)}
              </th>
              <FilaEtapas e={s.total} />
              <td className="px-3 py-2.5 text-right tabular-nums">{s.gasto > 0 ? formatPrecio(s.gasto) : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function SeccionSemanas({ datos }: { datos: TableroSemanal }) {
  const [activa, setActiva] = useState(0);
  const { semanas } = datos;
  const s = semanas[activa];
  if (!s) return null;
  const anterior = semanas[activa + 1];
  const pedidosConGasto = s.anuncios.filter((a) => a.gasto > 0).reduce((n, a) => n + a.pedidos, 0);

  function elegir(i: number) {
    if (i !== activa) tocar();
    setActiva(i);
  }

  return (
    <div className="mt-5 grid gap-5">
      <div role="radiogroup" aria-label="Semana" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {semanas.map((x, i) => (
          <button
            key={x.inicio}
            type="button"
            role="radio"
            aria-checked={i === activa}
            onClick={() => elegir(i)}
            className={`h-10 shrink-0 rounded-full px-4 text-sm font-semibold whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-brand-orange/60 focus-visible:outline-none ${
              i === activa
                ? 'bg-zinc-950 text-white dark:bg-zinc-100 dark:text-zinc-950'
                : 'border border-zinc-200 text-zinc-600 hover:text-zinc-900 dark:border-zinc-800 dark:text-zinc-300 dark:hover:text-zinc-50'
            }`}
          >
            {i === 0 ? 'Esta semana' : rango(x)}
          </button>
        ))}
      </div>

      <div className="grid gap-4 @3xl:grid-cols-5">
        <div className="@3xl:col-span-3">
          <h2 className="mb-2 text-sm font-semibold text-zinc-500 dark:text-zinc-400">
            Chats que llegaron por un anuncio, {rango(s)}
          </h2>
          <Embudo e={s.total} anterior={anterior?.total} />
        </div>
        <div className="grid content-start gap-3 @3xl:col-span-2">
          <Cifra etiqueta="Ventas de esos chats" valor={formatPrecio(s.total.ventas)} />
          <Cifra
            etiqueta="Gasto en Meta de la semana"
            valor={s.gasto > 0 ? formatPrecio(s.gasto) : '—'}
            nota={s.gasto > 0 ? undefined : 'Sin gasto sincronizado'}
          />
          <Cifra
            etiqueta="Costo por pedido"
            valor={pedidosConGasto > 0 && s.gasto > 0 ? formatPrecio(Math.round(s.gasto / pedidosConGasto)) : '—'}
            nota="Gasto de la semana entre los chats que pidieron"
          />
        </div>
      </div>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-zinc-500 dark:text-zinc-400">Por canal</h2>
        <TablaCanales s={s} />
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-zinc-500 dark:text-zinc-400">Por anuncio</h2>
        <TablaAnuncios anuncios={s.anuncios} />
      </section>

      <section>
        <h2 className="mb-2 text-sm font-semibold text-zinc-500 dark:text-zinc-400">Las últimas {semanas.length} semanas</h2>
        <TablaTendencia semanas={semanas} activa={activa} onElegir={elegir} />
      </section>

      <p className="text-xs text-zinc-500 dark:text-zinc-400">
        Cada chat cuenta en la semana (lunes a domingo) en que llegó por el anuncio, y su carrito y pedidos de los 7
        días siguientes suman a esa misma semana. Por eso la semana en curso y la anterior todavía pueden subir. Las
        ventas de caja cuentan cuando el cliente le escribió al bot desde el anuncio; lo que entra por el WhatsApp
        del local (315) no trae anuncio. Antes del 4 dic el carrito solo se ve si el cliente mandó el carrito del
        catálogo de WhatsApp o terminó pidiendo.
      </p>
    </div>
  );
}
