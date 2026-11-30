import Link from 'next/link';
import { pesosO, porcentajeO } from '@/lib/marketing-formato';
import { dividir, type CanalPagado, type Totales } from '@/lib/marketing-resumen';

// Mismo orden y color en la dona y en las fichas.
const COLOR: Record<CanalPagado['clave'], string> = { meta: '#2a78d6', google: '#eb6834', propias: '#1baf7a' };

function Dona({ canales, total }: { canales: CanalPagado[]; total: number }) {
  const partes = canales.map((c) => ({ c, pct: total > 0 ? (c.inversion / total) * 100 : 0 }));
  return (
    <div className="relative mx-auto h-40 w-40 shrink-0">
      <svg viewBox="0 0 42 42" className="h-full w-full -rotate-90" aria-hidden="true">
        <circle cx="21" cy="21" r="16" fill="none" strokeWidth="5" className="stroke-zinc-900/8 dark:stroke-white/10" />
        {partes.map(({ c, pct }, i) => (
          <circle
            key={c.clave}
            cx="21"
            cy="21"
            r="16"
            fill="none"
            strokeWidth="5"
            pathLength="100"
            stroke={COLOR[c.clave]}
            strokeDasharray={`${Math.max(0, pct - 1)} ${100 - Math.max(0, pct - 1)}`}
            strokeDashoffset={-partes.slice(0, i).reduce((s, p) => s + p.pct, 0)}
          />
        ))}
      </svg>
      <p className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-lg font-bold text-zinc-950 tabular-nums dark:text-white">{pesosO(total)}</span>
        <span className="text-[11px] text-zinc-600 dark:text-zinc-400">invertido</span>
      </p>
    </div>
  );
}

export default function CanalesMosaico({ canales, totales }: { canales: CanalPagado[]; totales: Totales }) {
  const suma = canales.reduce((s, c) => s + c.inversion, 0);
  return (
    <div className="grid gap-4 @4xl:grid-cols-12">
      <section className="vidrio rounded-3xl border border-zinc-200 p-5 @4xl:col-span-4 dark:border-zinc-800">
        <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-50">En qué se va la inversión</h2>
        <div className="mt-4">
          <Dona canales={canales} total={suma} />
        </div>
        <ul className="mt-4 space-y-1.5">
          {canales.map((c) => (
            <li key={c.clave} className="flex items-center gap-2 text-sm">
              <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm" style={{ background: COLOR[c.clave] }} />
              <span className="text-zinc-700 dark:text-zinc-300">{c.nombre}</span>
              <span className="ml-auto font-bold text-zinc-900 tabular-nums dark:text-zinc-50">{pesosO(c.inversion)}</span>
            </li>
          ))}
        </ul>
        {totales.inversion === null && (
          <p className="mt-3 text-xs text-zinc-600 dark:text-zinc-400">Falta una fuente: la suma es parcial.</p>
        )}
      </section>
      <ul className="grid gap-3 @xl:grid-cols-3 @4xl:col-span-8">
        {canales.map((c) => (
          <li key={c.clave}>
            <Link href={c.href} className="vidrio card-interactive flex h-full flex-col rounded-3xl border border-zinc-200 p-5 dark:border-zinc-800">
              <span className="flex items-center justify-between gap-2">
                <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-2xl text-base font-bold text-white" style={{ background: COLOR[c.clave] }}>
                  {c.nombre.charAt(0)}
                </span>
                <span aria-hidden="true" className="text-lg text-zinc-500">↗</span>
              </span>
              <span className="mt-4 text-sm font-bold text-zinc-900 dark:text-zinc-50">{c.nombre}</span>
              <span className="mt-auto pt-4 text-3xl font-medium text-zinc-950 tabular-nums dark:text-white">{c.pedidos}</span>
              <span className="text-xs text-zinc-600 dark:text-zinc-400">pedidos atribuidos · {pesosO(c.ventas)}</span>
              <span className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">
                Por pedido {pesosO(c.inversion > 0 ? dividir(c.inversion, c.pedidos || null) : null)} · {porcentajeO(suma > 0 ? (c.inversion / suma) * 100 : null)} de la inversión
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
