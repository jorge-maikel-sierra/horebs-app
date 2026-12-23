import { LISTA } from '@/components/formulario/estilos';
import Icono from '@/components/tienda/Icono';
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
        <circle cx="21" cy="21" r="16" fill="none" strokeWidth="5" className="stroke-linea" />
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
        <span className="text-titular text-tinta tabular-nums">{pesosO(total)}</span>
        <span className="text-nota text-tinta-2">invertido</span>
      </p>
    </div>
  );
}

export default function CanalesMosaico({ canales, totales }: { canales: CanalPagado[]; totales: Totales }) {
  const suma = canales.reduce((s, c) => s + c.inversion, 0);
  return (
    <div className="grid gap-4 @4xl:grid-cols-12">
      <section className="bg-superficie rounded-tarjeta p-5 @4xl:col-span-4">
        <h2 className="text-titular text-tinta">En qué se va la inversión</h2>
        <div className="mt-4">
          <Dona canales={canales} total={suma} />
        </div>
        <ul className="mt-4 space-y-1.5">
          {canales.map((c) => (
            <li key={c.clave} className="flex items-center gap-2 text-apoyo">
              <span aria-hidden="true" className="h-2.5 w-2.5 rounded-sm" style={{ background: COLOR[c.clave] }} />
              <span className="text-tinta">{c.nombre}</span>
              <span className="ml-auto font-semibold text-tinta tabular-nums">{pesosO(c.inversion)}</span>
            </li>
          ))}
        </ul>
        {totales.inversion === null && (
          <p className="mt-3 text-nota text-tinta-2">Falta una fuente: la suma es parcial.</p>
        )}
      </section>
      <ul className={`${LISTA} @4xl:col-span-8`}>
        {canales.map((c) => (
          <li key={c.clave}>
            <Link href={c.href} className="flex min-h-full items-center gap-4 p-5 active:bg-relleno">
              <span className="min-w-0 flex-1">
                <span className="block text-titular">{c.nombre}</span>
                <span className="mt-0.5 block text-nota text-tinta-2">
                  {pesosO(c.inversion > 0 ? dividir(c.inversion, c.pedidos || null) : null)} por pedido ·{' '}
                  {porcentajeO(suma > 0 ? (c.inversion / suma) * 100 : null)} de la inversión
                </span>
              </span>
              <span className="shrink-0 text-right tabular-nums">
                <span className="block text-titular">{pesosO(c.ventas)}</span>
                <span className="block text-nota text-tinta-2">
                  {c.pedidos} {c.pedidos === 1 ? 'pedido' : 'pedidos'}
                </span>
              </span>
              <span className="text-tinta-2">
                <Icono nombre="flecha" tamano={18} />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
