import {
  MODALIDAD_COCINA,
  esNuevo,
  horaBogota,
  minutosDesde,
  textoAlTerminar,
  textoEspera,
  urgenciaDe,
  type ItemCocina,
  type PedidoCocina,
  type Urgencia,
} from '@/lib/cocina';

const FRANJA: Record<Urgencia, string> = {
  tranquilo: 'bg-green-600',
  atento: 'bg-amber-500',
  urgente: 'bg-red-600',
};

const TIEMPO: Record<Urgencia, string> = {
  tranquilo: 'text-green-700 dark:text-green-400',
  atento: 'text-amber-600 dark:text-amber-400',
  urgente: 'text-red-600 motion-safe:animate-pulse dark:text-red-400',
};

function Pizza({ item }: { item: ItemCocina }) {
  return (
    <li className="flex gap-3">
      <span
        aria-label={`${item.cantidad} unidades`}
        className="flex h-12 min-w-12 shrink-0 items-center justify-center rounded-xl bg-brand-navy px-2 text-2xl font-extrabold text-white"
      >
        {item.cantidad}×
      </span>
      <div className="min-w-0">
        <p className="text-xl font-bold leading-tight text-zinc-900 sm:text-2xl dark:text-zinc-50">
          {item.producto}
          {item.variante && (
            <span className="ml-2 inline-block rounded-lg bg-zinc-200 px-2 py-0.5 align-middle text-base font-bold text-zinc-800 dark:bg-zinc-700 dark:text-zinc-100">
              {item.variante}
            </span>
          )}
        </p>
        {item.ingredientes.length > 0 && (
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {item.ingredientes.map((ing) => (
              <li
                key={ing}
                className="rounded-full border border-zinc-300 bg-white px-3 py-1 text-base font-medium capitalize text-zinc-800 dark:border-zinc-600 dark:bg-zinc-800 dark:text-zinc-100"
              >
                {ing}
              </li>
            ))}
          </ul>
        )}
      </div>
    </li>
  );
}

function Extras({ extras }: { extras: ItemCocina[] }) {
  return (
    <div className="rounded-xl border-2 border-dashed border-brand-orange p-3">
      <p className="text-sm font-bold uppercase tracking-wide text-zinc-600 dark:text-zinc-300">
        Extras
      </p>
      <ul className="mt-1.5 space-y-1">
        {extras.map((e, i) => (
          <li
            key={`${e.producto}-${e.variante}-${i}`}
            className="text-xl font-bold text-zinc-900 dark:text-zinc-50"
          >
            + {e.cantidad > 1 && `${e.cantidad}× `}
            {e.producto}
            {e.variante && (
              <span className="ml-1.5 text-base font-semibold text-zinc-600 dark:text-zinc-300">
                ({e.variante})
              </span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function Boton({
  pedido,
  ocupado,
  confirmando,
  onAccion,
}: {
  pedido: PedidoCocina;
  ocupado: boolean;
  confirmando: boolean;
  onAccion: () => void;
}) {
  const nuevo = esNuevo(pedido);
  const color = nuevo
    ? 'bg-brand-navy text-white'
    : confirmando
      ? 'bg-amber-400 text-zinc-900'
      : 'bg-green-700 text-white';
  const texto = nuevo
    ? 'Empezar a preparar'
    : confirmando
      ? '¿Seguro? Toca otra vez'
      : textoAlTerminar(pedido);
  return (
    <button
      type="button"
      onClick={onAccion}
      disabled={ocupado}
      className={`min-h-16 w-full rounded-2xl px-4 py-3 text-lg font-extrabold shadow-sm transition-transform active:scale-[0.98] disabled:opacity-60 sm:text-xl ${color}`}
    >
      {ocupado ? 'Un momento…' : texto}
    </button>
  );
}

export default function TarjetaCocina({
  pedido,
  ahora,
  ocupado,
  confirmando,
  onAccion,
}: {
  pedido: PedidoCocina;
  ahora: number;
  ocupado: boolean;
  confirmando: boolean;
  onAccion: () => void;
}) {
  const urgencia = urgenciaDe(pedido, ahora);
  const pizzas = pedido.items.filter((i) => !i.es_adicional);
  const extras = pedido.items.filter((i) => i.es_adicional);
  const espera = textoEspera(minutosDesde(pedido.created_at, ahora));

  return (
    <article className="relative overflow-hidden rounded-2xl border border-zinc-200 bg-white p-4 pl-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <span
        aria-hidden="true"
        className={`absolute inset-y-0 left-0 w-2.5 ${FRANJA[urgencia]}`}
      />
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-2xl font-extrabold text-zinc-900 dark:text-zinc-50">
            #{pedido.numero}
          </p>
          <p className="truncate text-base font-semibold text-zinc-600 dark:text-zinc-300">
            {pedido.cliente || 'Sin nombre'}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p
            className={`text-3xl font-black tabular-nums ${TIEMPO[urgencia]}`}
            aria-label={`Lleva esperando ${espera}`}
          >
            {espera}
          </p>
          <p className="text-sm font-semibold text-zinc-500 dark:text-zinc-400">
            esperando
          </p>
        </div>
      </header>

      <div className="mt-3 flex flex-wrap gap-2">
        <span className="rounded-full bg-zinc-900 px-3 py-1 text-base font-bold text-white dark:bg-zinc-100 dark:text-zinc-900">
          {MODALIDAD_COCINA[pedido.modalidad] ?? pedido.modalidad}
        </span>
        {pedido.programado_para && (
          <span className="rounded-full bg-sky-100 px-3 py-1 text-base font-bold text-sky-900 dark:bg-sky-950 dark:text-sky-200">
            Reserva · {horaBogota(pedido.programado_para)}
          </span>
        )}
        {pedido.estado === 'pendiente' && (
          <span className="rounded-full bg-amber-100 px-3 py-1 text-base font-bold text-amber-900 dark:bg-amber-950 dark:text-amber-200">
            Sin confirmar
          </span>
        )}
      </div>

      <ul className="mt-4 space-y-4">
        {pizzas.map((item, i) => (
          <Pizza key={`${item.producto}-${item.variante}-${i}`} item={item} />
        ))}
      </ul>

      {extras.length > 0 && (
        <div className="mt-4">
          <Extras extras={extras} />
        </div>
      )}

      {pedido.notas && (
        <p className="mt-4 rounded-xl border-2 border-amber-400 bg-amber-50 p-3 text-lg font-semibold text-amber-950 dark:bg-amber-950/40 dark:text-amber-100">
          <span className="mr-1.5" aria-hidden="true">
            ⚠
          </span>
          {pedido.notas}
        </p>
      )}

      <div className="mt-4">
        <Boton
          pedido={pedido}
          ocupado={ocupado}
          confirmando={confirmando}
          onAccion={onAccion}
        />
      </div>
    </article>
  );
}
