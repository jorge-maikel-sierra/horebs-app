import { BOTON_PRINCIPAL, BOTON_TEXTO, CAMPO } from '@/components/formulario/estilos';
import LineaCarrito from '@/components/pos/estacion/LineaCarrito';
import { formatPrecio } from '@/lib/formato';
import type { Producto } from '@/lib/pos/catalogo';
import type { Linea } from '@/lib/pos/pedido';

/** El pedido de la mesa antes de ir a cocina. Sin cobro, descuentos ni puntos: eso es de la caja. */
export default function CarritoSalon({
  mesa,
  lineas,
  catalogo,
  total,
  nombre,
  nota,
  enviando,
  error,
  onNombre,
  onNota,
  onCantidad,
  onDuplicar,
  onEliminar,
  onEditar,
  onVaciar,
  onEnviar,
}: {
  mesa: string;
  lineas: Linea[];
  catalogo: Producto[];
  total: number;
  nombre: string;
  nota: string;
  enviando: boolean;
  error: string | null;
  onNombre: (v: string) => void;
  onNota: (v: string) => void;
  onCantidad: (id: string, delta: number) => void;
  onDuplicar: (id: string) => void;
  onEliminar: (id: string) => void;
  onEditar: (id: string) => void;
  onVaciar: () => void;
  onEnviar: () => void;
}) {
  const vacio = lineas.length === 0;
  return (
    <aside aria-label={`Pedido de ${mesa}`} className="flex h-full min-h-0 w-full flex-col bg-superficie">
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <div className="flex min-h-11 items-center justify-between">
          <h2 className="truncate text-titulo-hoja">{mesa}</h2>
          {!vacio && (
            <button type="button" onClick={onVaciar} className={`${BOTON_TEXTO} -mr-3`}>
              Vaciar
            </button>
          )}
        </div>
        {vacio ? (
          <p className="py-10 text-center text-apoyo text-tinta-2">Toca un producto para agregarlo.</p>
        ) : (
          <ul className="divide-y divide-linea">
            {lineas.map((l) => (
              <LineaCarrito
                key={l.id}
                l={l}
                catalogo={catalogo}
                politica="mayor"
                onMas={() => onCantidad(l.id, 1)}
                onMenos={() => onCantidad(l.id, -1)}
                onDuplicar={() => onDuplicar(l.id)}
                onEliminar={() => onEliminar(l.id)}
                onEditar={l.tipo === 'pizza' ? () => onEditar(l.id) : undefined}
              />
            ))}
          </ul>
        )}
        <div className="space-y-3 border-t border-linea pt-4">
          <label className="block text-nota">
            Nombre del cliente (opcional)
            <input
              value={nombre}
              onChange={(e) => onNombre(e.target.value)}
              maxLength={80}
              className={`mt-1.5 ${CAMPO}`}
            />
          </label>
          <label className="block text-nota">
            Nota para la cocina (opcional)
            <input
              value={nota}
              onChange={(e) => onNota(e.target.value)}
              maxLength={200}
              placeholder="Ej. jugo sin azúcar"
              className={`mt-1.5 ${CAMPO}`}
            />
          </label>
        </div>
      </div>
      <div className="shrink-0 space-y-3 border-t border-linea p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        {error && (
          <p role="alert" className="rounded-control bg-peligro-suave px-3 py-2 text-apoyo text-peligro">
            {error}
          </p>
        )}
        <p className="flex items-end justify-between">
          <span className="text-titular">Total</span>
          <span className="text-titulo-grande tabular-nums">{formatPrecio(total)}</span>
        </p>
        <button
          type="button"
          disabled={vacio || enviando}
          onClick={onEnviar}
          className={`${BOTON_PRINCIPAL} min-h-14 w-full`}
        >
          {enviando ? 'Enviando…' : 'Enviar a cocina'}
        </button>
      </div>
    </aside>
  );
}
