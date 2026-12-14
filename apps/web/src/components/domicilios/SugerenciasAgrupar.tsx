import type { SugerenciaDomicilio } from './tipos';

/**
 * Pedidos sin domiciliario de una misma zona que salen bien juntos. Solo
 * sugiere: la caja acepta con un toque o asigna cada uno por su cuenta.
 */
export default function SugerenciasAgrupar({
  sugerencias,
  codigos,
  ocupado,
  onAceptar,
}: {
  sugerencias: SugerenciaDomicilio[];
  /** id de pedido → texto corto para reconocerlo. */
  codigos: Map<string, string>;
  ocupado: boolean;
  onAceptar: (s: SugerenciaDomicilio) => void;
}) {
  if (sugerencias.length === 0) return null;
  return (
    <section aria-label="Sugerencias de salida" className="mt-4 space-y-3">
      {sugerencias.map((s) => (
        <div
          key={s.pedido_ids.join('-')}
          className="rounded-2xl border border-[color:var(--pos-primario)] bg-[color:var(--pos-superficie)] p-4"
        >
          <p className="font-bold">
            {s.pedido_ids.length} domicilios para {s.zona_nombre}: pueden salir juntos
          </p>
          <p className="mt-1 text-sm text-[color:var(--pos-secundario)]">
            {s.pedido_ids.map((id) => `#${codigos.get(id) ?? id.slice(0, 8)}`).join(' · ')} · el más viejo lleva{' '}
            {s.espera_min} min
          </p>
          {s.domiciliario_id ? (
            <button
              type="button"
              disabled={ocupado}
              onClick={() => onAceptar(s)}
              className="btn-press mt-3 min-h-11 rounded-lg bg-[color:var(--pos-primario)] px-4 text-sm font-bold text-white disabled:opacity-60"
            >
              Asignar los {s.pedido_ids.length} a {s.domiciliario_nombre}
            </button>
          ) : (
            <p className="mt-2 text-xs text-[color:var(--pos-secundario)]">
              No hay domiciliarios activos para sugerir.
            </p>
          )}
        </div>
      ))}
    </section>
  );
}
