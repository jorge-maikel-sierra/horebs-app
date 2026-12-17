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

/** El tiempo pesa más con la espera: se lee de lejos sin depender solo del color. */
const TIEMPO: Record<Urgencia, string> = {
  tranquilo: 'bg-exito-suave text-exito',
  atento: 'bg-marca-sol text-sobre-sol',
  urgente: 'bg-peligro text-superficie',
};

function Pizza({ item }: { item: ItemCocina }) {
  return (
    <li>
      <p className="text-titulo-hoja">
        {item.cantidad} × {item.producto}
      </p>
      {item.variante && <p className="text-titular">{item.variante}</p>}
      {item.ingredientes.length > 0 && (
        <p className="text-apoyo text-tinta-2">{item.ingredientes.join(', ')}</p>
      )}
    </li>
  );
}

function Extras({ extras }: { extras: ItemCocina[] }) {
  return (
    <ul aria-label="Extras" className="mt-3 space-y-1 border-t border-linea pt-3">
      {extras.map((e, i) => (
        <li key={`${e.producto}-${e.variante}-${i}`} className="text-titular">
          + {e.cantidad > 1 && `${e.cantidad} × `}
          {e.producto}
          {e.variante && <span className="text-apoyo text-tinta-2"> ({e.variante})</span>}
        </li>
      ))}
    </ul>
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
    ? 'bg-tinta text-superficie'
    : confirmando
      ? 'bg-marca-sol text-sobre-sol'
      : 'bg-exito text-superficie';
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
      className={`presionable min-h-14 w-full rounded-control px-4 py-3 text-titular disabled:opacity-60 ${color}`}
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
    <article className="flex min-w-0 flex-col rounded-tarjeta bg-superficie p-4">
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-titulo-hoja tabular-nums">#{pedido.numero}</h2>
          <p className="truncate text-apoyo text-tinta-2">
            {MODALIDAD_COCINA[pedido.modalidad] ?? pedido.modalidad} ·{' '}
            {pedido.cliente || 'Sin nombre'}
          </p>
        </div>
        <p
          className={`shrink-0 rounded-full px-3 py-1 text-titular tabular-nums ${TIEMPO[urgencia]}`}
          aria-label={`Lleva esperando ${espera}`}
        >
          {espera}
        </p>
      </header>

      <p className="mt-2 text-apoyo font-semibold">
        {nuevo ? (pedido.estado === 'pendiente' ? 'Sin confirmar' : 'Por empezar') : 'Preparando'}
        {pedido.programado_para && (
          <span className="text-aviso"> · Reserva {horaBogota(pedido.programado_para)}</span>
        )}
      </p>

      <ul className="mt-3 space-y-3 border-t border-linea pt-3">
        {pizzas.map((item, i) => (
          <Pizza key={`${item.producto}-${item.variante}-${i}`} item={item} />
        ))}
      </ul>

      {extras.length > 0 && <Extras extras={extras} />}

      {pedido.notas && (
        <p className="mt-3 rounded-foto bg-aviso-suave p-3 text-titular whitespace-pre-line text-aviso">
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
