import { BOTON_REDONDO } from '@/components/formulario/estilos';
import Icono from '@/components/tienda/Icono';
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
    <section className="flex h-full flex-col justify-between rounded-tarjeta bg-superficie p-5">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-titular">Clientes por recuperar</h2>
        <Link
          href="/admin/marketing?vista=audiencia"
          aria-label="Ver clientes por segmento"
          className={`${BOTON_REDONDO} -mt-2.5 -mr-2 print:hidden`}
        >
          <Icono nombre="flecha" tamano={20} />
        </Link>
      </div>
      <p className="mt-2">
        <span className="text-titulo-grande tabular-nums">{numeroO(enRiesgo)}</span>
        <span className="mt-1 block text-apoyo text-tinta-2">en riesgo: sin comprar hace 31 a 90 días</span>
      </p>
      <dl className="mt-6 space-y-2.5">
        {ciclo.segmentos.map((s) => (
          <div key={s.clave} className="grid grid-cols-[5rem_1fr_3rem] items-center gap-2 text-nota">
            <dt>{NOMBRE[s.clave]}</dt>
            <dd aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-relleno">
              <div className="h-full rounded-full bg-tinta" style={{ width: `${(s.clientes / max) * 100}%` }} />
            </dd>
            <dd className="text-right font-semibold tabular-nums">{numeroO(s.clientes)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
