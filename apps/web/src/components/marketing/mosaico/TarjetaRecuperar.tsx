import Link from 'next/link';
import { numeroO } from '@/lib/marketing-formato';
import type { CicloVidaDto, ClaveSegmento } from '@/lib/marketing-metricas.tipos';

const NOMBRE: Record<ClaveSegmento, string> = {
  activos: 'Activos',
  en_riesgo: 'En riesgo',
  dormidos: 'Dormidos',
  perdidos: 'Perdidos',
};

/** La oportunidad más cercana: quienes todavía se pueden traer de vuelta. */
export default function TarjetaRecuperar({ ciclo }: { ciclo: CicloVidaDto }) {
  const enRiesgo = ciclo.segmentos.find((s) => s.clave === 'en_riesgo')?.clientes ?? 0;
  const max = Math.max(1, ...ciclo.segmentos.map((s) => s.clientes));
  return (
    <section className="btn-gradient superficie-oscura flex h-full flex-col justify-between rounded-3xl p-5 text-white shadow-lg shadow-brand-orange/25">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-base font-bold">Clientes por recuperar</h2>
        <Link
          href="/admin/marketing?vista=audiencia"
          aria-label="Ver clientes por segmento"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/18 text-lg print:hidden"
        >
          ↗
        </Link>
      </div>
      <p className="mt-4">
        <span className="text-6xl font-medium tracking-tight tabular-nums">{numeroO(enRiesgo)}</span>
        <span className="mt-1 block text-sm text-white/90">en riesgo: sin comprar hace 31 a 90 días</span>
      </p>
      <dl className="mt-6 space-y-2.5">
        {ciclo.segmentos.map((s) => (
          <div key={s.clave} className="grid grid-cols-[5rem_1fr_3rem] items-center gap-2 text-xs">
            <dt className="font-semibold">{NOMBRE[s.clave]}</dt>
            <dd aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-white/20">
              <div className="h-full rounded-full bg-white" style={{ width: `${(s.clientes / max) * 100}%` }} />
            </dd>
            <dd className="text-right font-bold tabular-nums">{numeroO(s.clientes)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
