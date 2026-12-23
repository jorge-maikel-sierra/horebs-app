import type { InformeBot } from '@/components/informes/informes.tipos';

const PCT = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });

function pct(parte: number, total: number) {
  return total > 0 ? `${PCT.format((parte / total) * 100)}%` : '—';
}

/**
 * Embudo de conversación → pedido → entrega. El largo de cada barra es
 * relativo al primer paso; entre pasos va la conversión de uno al siguiente,
 * que es lo que el dueño quiere mover. Cancelados y derivaciones son fugas,
 * no pasos, por eso van aparte.
 */
export default function EmbudoBot({ bot }: { bot: InformeBot }) {
  const pasos = [
    { etiqueta: 'Conversaciones', valor: bot.conversaciones },
    { etiqueta: 'Pedidos creados', valor: bot.pedidos },
    { etiqueta: 'Entregados', valor: bot.entregados },
  ];
  const base = Math.max(1, bot.conversaciones);

  return (
    <div>
      <ol className="space-y-1">
        {pasos.map((p, i) => (
          <li key={p.etiqueta}>
            {i > 0 && (
              <p className="flex items-center gap-2 py-1.5 pl-1 text-nota text-tinta-2">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 5v14M6 13l6 6 6-6" />
                </svg>
                <span>
                  <strong className="font-semibold text-tinta tabular-nums">
                    {pct(p.valor, pasos[i - 1].valor)}
                  </strong>{' '}
                  {i === 1 ? 'terminó en pedido' : 'se entregó'}
                </span>
              </p>
            )}
            <div className="flex items-baseline justify-between gap-3 text-apoyo">
              <span className="font-medium text-tinta">{p.etiqueta}</span>
              <span className="font-semibold text-tinta tabular-nums">{p.valor}</span>
            </div>
            <div className="mt-1 h-3 w-full overflow-hidden rounded-r-[4px] bg-relleno">
              <div
                className="h-full rounded-r-[4px] bg-[#eb6834] dark:bg-[#d95926]"
                style={{ width: `${Math.max(p.valor > 0 ? 1 : 0, (p.valor / base) * 100)}%` }}
              />
            </div>
          </li>
        ))}
      </ol>

      <dl className="mt-5 grid grid-cols-2 gap-3 border-t border-linea pt-4">
        <div>
          <dt className="text-nota text-tinta-2">Cancelados</dt>
          <dd className="text-titular text-tinta tabular-nums">
            {bot.cancelados}
            <span className="ml-1.5 text-nota font-medium text-tinta-2">
              {pct(bot.cancelados, bot.pedidos)} de los pedidos
            </span>
          </dd>
        </div>
        <div>
          <dt className="text-nota text-tinta-2">Pasadas a una persona</dt>
          <dd className="text-titular text-tinta tabular-nums">
            {bot.derivaciones}
            <span className="ml-1.5 text-nota font-medium text-tinta-2">
              {pct(bot.derivaciones, bot.conversaciones)} de las charlas
            </span>
          </dd>
        </div>
      </dl>
    </div>
  );
}
