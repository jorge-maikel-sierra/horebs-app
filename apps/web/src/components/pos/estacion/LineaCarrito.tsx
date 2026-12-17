import { formatPrecio } from '@/lib/formato';
import type { Producto } from '@/lib/pos/catalogo';
import {
  modificacionesLinea,
  nombreLinea,
  precioUnitarioLinea,
  totalLinea,
  type Linea,
  type PoliticaMitad,
} from '@/lib/pos/pedido';
import { BOTON_REDONDO, BOTON_TEXTO } from '@/components/formulario/estilos';
import Icono from '@/components/tienda/Icono';

/** Un producto del pedido en curso: cantidad, cambios y precio. */
export default function LineaCarrito({
  l,
  catalogo,
  politica,
  onMas,
  onMenos,
  onDuplicar,
  onEliminar,
  onEditar,
}: {
  l: Linea;
  catalogo: Producto[];
  politica: PoliticaMitad;
  onMas: () => void;
  onMenos: () => void;
  onDuplicar: () => void;
  onEliminar: () => void;
  onEditar?: () => void;
}) {
  const mods = modificacionesLinea(l, catalogo);
  const unit = precioUnitarioLinea(l, catalogo, politica);
  return (
    <li className="py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-titular">{nombreLinea(l, catalogo)}</p>
          <p className="text-nota text-tinta-2">
            {l.tipo === 'pizza' ? l.tamano : l.varianteNombre}
            {l.cantidad > 1 && ` · ${formatPrecio(unit)} c/u`}
          </p>
          {mods.map((m) => (
            <p key={m} className="text-nota text-aviso">{m}</p>
          ))}
        </div>
        <p className="shrink-0 text-titular tabular-nums">{formatPrecio(totalLinea(l, catalogo, politica))}</p>
      </div>
      <div className="mt-2 flex items-center justify-between">
        <div className="flex items-center rounded-full bg-relleno" role="group" aria-label="Cantidad">
          <button type="button" className={BOTON_REDONDO} onClick={onMenos} aria-label="Quitar uno">
            <Icono nombre="menos" tamano={18} />
          </button>
          <span className="min-w-6 text-center text-apoyo font-semibold tabular-nums" aria-live="polite">{l.cantidad}</span>
          <button type="button" className={BOTON_REDONDO} onClick={onMas} aria-label="Agregar uno">
            <Icono nombre="mas" tamano={18} />
          </button>
        </div>
        <div className="flex">
          {onEditar && <button type="button" onClick={onEditar} className={BOTON_TEXTO}>Editar</button>}
          <button type="button" onClick={onDuplicar} aria-label="Duplicar" title="Duplicar" className={BOTON_REDONDO}>
            <Icono nombre="copiar" tamano={18} />
          </button>
          <button type="button" onClick={onEliminar} aria-label="Eliminar" title="Eliminar" className={BOTON_REDONDO}>
            <Icono nombre="quitar" tamano={18} />
          </button>
        </div>
      </div>
    </li>
  );
}
