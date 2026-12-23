import { BOTON_SECUNDARIO } from '@/components/formulario/estilos';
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
          className="rounded-tarjeta bg-superficie p-4"
        >
          <p className="text-titular">
            {s.pedido_ids.length} domicilios para {s.zona_nombre}: pueden salir juntos
          </p>
          <p className="mt-1 text-apoyo text-tinta-2">
            {s.pedido_ids.map((id) => `#${codigos.get(id) ?? id.slice(0, 8)}`).join(' · ')} · el más viejo lleva{' '}
            {s.espera_min} min
          </p>
          {s.domiciliario_id ? (
            <button
              type="button"
              disabled={ocupado}
              onClick={() => onAceptar(s)}
              className={`${BOTON_SECUNDARIO} mt-3`}
            >
              Asignar los {s.pedido_ids.length} a {s.domiciliario_nombre}
            </button>
          ) : (
            <p className="mt-2 text-nota text-tinta-2">
              No hay domiciliarios activos para sugerir.
            </p>
          )}
        </div>
      ))}
    </section>
  );
}
