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
  tranquilo: 'bg-emerald-500',
  atento: 'bg-amber-400',
  urgente: 'bg-red-500',
};

const TIEMPO: Record<Urgencia, string> = {
  tranquilo: 'text-emerald-300',
  atento: 'text-amber-300',
  urgente: 'text-red-300 motion-safe:animate-pulse',
};

function Pizza({ item }: { item: ItemCocina }) {
  return (
    <li>
      <p className="text-lg font-bold leading-tight">
        {item.cantidad} × {item.producto}
        {item.variante && (
          <span className="ml-2 inline-block rounded-md bg-white/15 px-2 py-0.5 align-middle text-sm font-bold">
            {item.variante}
          </span>
        )}
      </p>
      {item.ingredientes.length > 0 && (
        <ul className="mt-1.5 flex flex-wrap gap-1.5">
          {item.ingredientes.map((ing) => (
            <li
              key={ing}
              className="rounded-full border border-white/20 px-2.5 py-0.5 text-sm font-medium capitalize text-white/85"
            >
              {ing}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function Extras({ extras }: { extras: ItemCocina[] }) {
  return (
    <div className="rounded-xl border-2 border-dashed border-white/30 p-3">
      <p className="text-xs font-bold uppercase tracking-wide text-white/60">
        Extras
      </p>
      <ul className="mt-1.5 space-y-1">
        {extras.map((e, i) => (
          <li
            key={`${e.producto}-${e.variante}-${i}`}
            className="text-base font-bold"
          >
            + {e.cantidad > 1 && `${e.cantidad}× `}
            {e.producto}
            {e.variante && (
              <span className="ml-1.5 text-sm font-semibold text-white/70">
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
      ? 'bg-amber-300 text-zinc-900'
      : 'bg-emerald-500 text-white hover:bg-emerald-400';
  const texto = nuevo
    ? 'Iniciar preparación'
    : confirmando
      ? '¿Seguro? Toca otra vez'
      : `Marcar listo · ${textoAlTerminar(pedido).replace('Listo · ', '')}`;
  return (
    <button
      type="button"
      onClick={onAccion}
      disabled={ocupado}
      className={`min-h-14 w-full rounded-xl px-4 py-3 text-base font-extrabold transition-transform active:scale-[0.98] disabled:opacity-60 ${color}`}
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
  const nuevo = esNuevo(pedido);

  return (
    <article className="relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/[0.06] p-4 pt-5 text-white">
      <span
        aria-hidden="true"
        className={`absolute inset-x-0 top-0 h-1.5 ${FRANJA[urgencia]}`}
      />
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xl font-extrabold">#{pedido.numero}</p>
          <p className="text-sm font-semibold text-white/65">
            {MODALIDAD_COCINA[pedido.modalidad] ?? pedido.modalidad}
          </p>
        </div>
        <p
          className={`shrink-0 text-xl font-black tabular-nums ${TIEMPO[urgencia]}`}
          aria-label={`Lleva esperando ${espera}`}
        >
          {espera}
        </p>
      </header>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <span
          className={`rounded-full px-3 py-0.5 text-sm font-bold ${
            nuevo ? 'bg-white/15 text-white' : 'bg-amber-300 text-zinc-900'
          }`}
        >
          {nuevo ? 'Pendiente' : 'Preparando'}
        </span>
        {pedido.programado_para && (
          <span className="rounded-full bg-sky-200 px-3 py-0.5 text-sm font-bold text-sky-950">
            Reserva · {horaBogota(pedido.programado_para)}
          </span>
        )}
        {pedido.estado === 'pendiente' && (
          <span className="rounded-full bg-amber-200 px-3 py-0.5 text-sm font-bold text-amber-950">
            Sin confirmar
          </span>
        )}
      </div>

      <p className="mt-2 truncate text-base font-semibold text-white/80">
        {pedido.cliente || 'Sin nombre'}
      </p>

      <ul className="mt-3 space-y-3">
        {pizzas.map((item, i) => (
          <Pizza key={`${item.producto}-${item.variante}-${i}`} item={item} />
        ))}
      </ul>

      {extras.length > 0 && (
        <div className="mt-3">
          <Extras extras={extras} />
        </div>
      )}

      {pedido.notas && (
        <p className="mt-3 whitespace-pre-line rounded-xl border-2 border-amber-300 bg-amber-300/15 p-3 text-base font-semibold text-amber-100">
          <span className="mr-1.5" aria-hidden="true">
            ⚠
          </span>
          {pedido.notas}
        </p>
      )}

      <div className="mt-auto pt-4">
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
