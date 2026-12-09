'use client';

import { useRecurso } from '@/components/anuncios/use-recurso';
import { formatPrecio } from '@/lib/formato';

type Estado =
  | 'pendiente'
  | 'enviado'
  | 'respondio'
  | 'pidio'
  | 'leyo_sin_responder'
  | 'no_leyo'
  | 'numero_invalido'
  | 'no_entregado'
  | 'baja'
  | 'ya_volvio'
  | 'error';

type Resumen = {
  activa: boolean;
  max_dia: number;
  dias_sin_respuesta: number;
  total: number;
  por_estado: Record<Estado, number>;
  enviados: number;
  pedidos: number;
  ventas: number;
  tasa_respuesta: number | null;
  tasa_pedido: number | null;
};

const ETIQUETAS: { estado: Estado; etiqueta: string }[] = [
  { estado: 'pendiente', etiqueta: 'Por enviar' },
  { estado: 'enviado', etiqueta: 'Esperando respuesta' },
  { estado: 'respondio', etiqueta: 'Respondieron sin pedir' },
  { estado: 'leyo_sin_responder', etiqueta: 'Lo leyeron y no respondieron' },
  { estado: 'no_leyo', etiqueta: 'No lo leyeron (posible número cambiado)' },
  { estado: 'numero_invalido', etiqueta: 'Número sin WhatsApp' },
  { estado: 'no_entregado', etiqueta: 'Meta no lo entregó' },
  { estado: 'baja', etiqueta: 'Pidieron no recibir más' },
  { estado: 'ya_volvio', etiqueta: 'Volvieron por su cuenta' },
  { estado: 'error', etiqueta: 'Error al enviar' },
];

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-zinc-500 dark:text-zinc-400">{etiqueta}</dt>
      <dd className="mt-0.5 truncate text-lg font-bold text-zinc-900 tabular-nums dark:text-zinc-50">{valor}</dd>
    </div>
  );
}

/**
 * Reactivación de los clientes del sitio viejo que no han vuelto: cuántos
 * recibieron la oferta, cuántos pidieron y cuántos quedaron sin respuesta.
 */
export default function TarjetaReactivacion() {
  const { datos: r } = useRecurso<Resumen>(
    '/admin/reactivacion-historico',
    'No se pudo cargar la reactivación.',
  );
  if (!r || r.total === 0) return null;
  const pct = (v: number | null) => (v == null ? '—' : `${v}%`);
  return (
    <section className="card-gradient vidrio mt-6 rounded-2xl border border-zinc-200 p-5 dark:border-zinc-800">
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-semibold text-zinc-900 dark:text-zinc-50">Clientes del sitio viejo</h2>
        <span
          className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
            r.activa
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-400'
              : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'
          }`}
        >
          {r.activa ? `Enviando ${r.max_dia} por día` : 'Apagada'}
        </span>
      </div>
      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
        {r.total} clientes que no han vuelto reciben la oferta del mes por el bot. Quien no responde en{' '}
        {r.dias_sin_respuesta} días queda aparte.
      </p>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 @2xl:grid-cols-5">
        <Dato etiqueta="Enviados" valor={String(r.enviados)} />
        <Dato etiqueta="Respondieron" valor={pct(r.tasa_respuesta)} />
        <Dato etiqueta="Pidieron" valor={`${r.pedidos} (${pct(r.tasa_pedido)})`} />
        <Dato etiqueta="Ventas" valor={formatPrecio(r.ventas)} />
        <Dato etiqueta="Por enviar" valor={String(r.por_estado.pendiente)} />
      </dl>
      <ul className="mt-4 grid gap-x-6 gap-y-1 border-t border-zinc-200 pt-4 text-sm @2xl:grid-cols-2 dark:border-zinc-800">
        {ETIQUETAS.filter((e) => e.estado !== 'pendiente' && r.por_estado[e.estado] > 0).map((e) => (
          <li key={e.estado} className="flex justify-between gap-3 text-zinc-600 dark:text-zinc-400">
            <span>{e.etiqueta}</span>
            <span className="font-semibold text-zinc-900 tabular-nums dark:text-zinc-50">
              {r.por_estado[e.estado]}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
