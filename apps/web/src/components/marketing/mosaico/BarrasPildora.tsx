import { BOTON_TEXTO } from '@/components/formulario/estilos';
import Link from 'next/link';
import { numeroO } from '@/lib/marketing-formato';
import type { DiaSemanaDto } from '@/lib/marketing-metricas.tipos';

const DIAS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const ORDEN = [1, 2, 3, 4, 5, 6, 0];

/** Pedidos por día de la semana en columnas de pastilla; la mejor va encendida. */
export default function BarrasPildora({ dias }: { dias: DiaSemanaDto[] }) {
  const lista = ORDEN.flatMap((d) => dias.filter((x) => x.dia === d));
  const max = Math.max(...lista.map((d) => d.pedidos_por_fecha ?? 0));
  const mejor = lista.find((d) => d.pedidos_por_fecha === max && max > 0);
  return (
    <section className="bg-superficie flex h-full flex-col rounded-tarjeta p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-titular text-tinta">Pedidos por día</h2>
          <p className="text-nota text-tinta-2">Promedio por día de la semana</p>
        </div>
        <Link href="/admin/marketing?vista=operacion" className={`${BOTON_TEXTO} -mt-2.5 -mr-3 shrink-0 print:hidden`}>
          Ver horas
        </Link>
      </div>
      <ol className="mt-6 flex flex-1 items-end justify-between gap-2" style={{ minHeight: 184 }}>
        {lista.map((d) => {
          const valor = d.pedidos_por_fecha ?? 0;
          const destacada = d === mejor;
          return (
            <li key={d.dia} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2">
              <span className={destacada ? 'rounded-full bg-tinta px-2 py-1 text-nota font-semibold text-superficie tabular-nums' : 'text-nota font-semibold text-tinta tabular-nums'}>
                {numeroO(d.pedidos_por_fecha)}
              </span>
              <span
                aria-hidden="true"
                className={`w-full max-w-9 origin-bottom rounded-full transition-[height] duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] starting:scale-y-0 motion-reduce:transition-none ${destacada ? 'bg-accion' : 'bg-relleno'}`}
                style={{ height: `${Math.max(8, max ? (valor / max) * 140 : 0)}px` }}
              />
              <span className="text-nota text-tinta-2">{DIAS[d.dia]}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
