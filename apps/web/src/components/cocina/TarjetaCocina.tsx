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
        className="flex h-12 min-w-12 shrink-0 items-center justify-center rounded-xl bg-[color:var(--pos-lateral)] px-2 text-2xl font-extrabold text-white"
      >
        {item.cantidad}×
      </span>
      <div className="min-w-0">
        <p className="text-xl font-bold leading-tight text-[color:var(--pos-texto)] sm:text-2xl">
          {item.producto}
          {item.variante && (
            <span className="ml-2 inline-block rounded-lg bg-[color:var(--pos-suave)] px-2 py-0.5 align-middle text-base font-bold text-[color:var(--pos-primario)]">
              {item.variante}
            </span>
          )}
        </p>
        {item.ingredientes.length > 0 && (
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {item.ingredientes.map((ing) => (
              <li
                key={ing}
                className="rounded-full border border-[color:var(--pos-borde)] bg-[color:var(--pos-fondo)] px-3 py-1 text-base font-medium capitalize text-[color:var(--pos-texto)]"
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
    <div className="rounded-xl border-2 border-dashed border-[color:var(--pos-primario)] p-3">
      <p className="text-sm font-bold uppercase tracking-wide text-[color:var(--pos-secundario)]">
        Extras
      </p>
      <ul className="mt-1.5 space-y-1">
        {extras.map((e, i) => (
          <li
            key={`${e.producto}-${e.variante}-${i}`}
            className="text-xl font-bold text-[color:var(--pos-texto)]"
          >
            + {e.cantidad > 1 && `${e.cantidad}× `}
            {e.producto}
            {e.variante && (
              <span className="ml-1.5 text-base font-semibold text-[color:var(--pos-secundario)]">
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
    ? 'bg-[color:var(--pos-primario)] text-white hover:bg-[color:var(--pos-primario-hover)]'
    : confirmando
      ? 'bg-[color:var(--pos-acento)] text-[color:var(--pos-lateral)]'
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
    <article className="relative overflow-hidden rounded-xl border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] p-4 pl-6 text-[color:var(--pos-texto)] shadow-sm">
      <span
        aria-hidden="true"
        className={`absolute inset-y-0 left-0 w-2.5 ${FRANJA[urgencia]}`}
      />
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-2xl font-extrabold">
            #{pedido.numero}
          </p>
          <p className="truncate text-base font-semibold text-[color:var(--pos-secundario)]">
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
          <p className="text-sm font-semibold text-[color:var(--pos-secundario)]">
            esperando
          </p>
        </div>
      </header>

      <div className="mt-3 flex flex-wrap gap-2">
        <span className="rounded-full bg-[color:var(--pos-lateral)] px-3 py-1 text-base font-bold text-white">
          {MODALIDAD_COCINA[pedido.modalidad] ?? pedido.modalidad}
        </span>
        {pedido.programado_para && (
          <span className="rounded-full bg-sky-100 px-3 py-1 text-base font-bold text-sky-900 dark:bg-sky-950 dark:text-sky-200">
            Reserva · {horaBogota(pedido.programado_para)}
          </span>
        )}
        {pedido.estado === 'pendiente' && (
          <span className="rounded-full bg-[color:var(--pos-aviso-suave)] px-3 py-1 text-base font-bold text-[color:var(--pos-aviso)]">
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
        <p className="mt-4 rounded-xl whitespace-pre-line border-2 border-[color:var(--pos-acento)] bg-[color:var(--pos-aviso-suave)] p-3 text-lg font-semibold text-[color:var(--pos-aviso)]">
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
