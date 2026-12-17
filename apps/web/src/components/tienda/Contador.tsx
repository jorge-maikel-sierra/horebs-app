import Icono from './Icono';

const MAXIMO = 20;
const BOTON =
  'presionable grid size-11 place-items-center rounded-full bg-relleno disabled:cursor-not-allowed disabled:text-tinta-2 disabled:opacity-60';

/** Menos, cantidad y más. Con `onQuitar`, el último "menos" saca el producto. */
export function ControlCantidad({
  valor,
  onCambiar,
  nombre,
  onQuitar,
}: {
  valor: number;
  onCambiar: (valor: number) => void;
  nombre?: string;
  onQuitar?: () => void;
}) {
  const de = nombre ? ` de ${nombre}` : '';
  const quita = valor <= 1 && onQuitar;
  return (
    <div role="group" aria-label={`Cantidad${de}`} className="flex items-center gap-1">
      <button
        type="button"
        disabled={valor <= 1 && !onQuitar}
        onClick={() => (quita ? quita() : onCambiar(valor - 1))}
        aria-label={quita ? `Quitar ${nombre} del pedido` : `Quitar uno${de}`}
        className={BOTON}
      >
        <Icono nombre={quita ? 'quitar' : 'menos'} />
      </button>
      <output aria-live="polite" className="min-w-9 text-center text-titular tabular-nums">
        {valor}
      </output>
      <button
        type="button"
        disabled={valor >= MAXIMO}
        onClick={() => onCambiar(valor + 1)}
        aria-label={`Agregar uno${de}`}
        className={BOTON}
      >
        <Icono nombre="mas" />
      </button>
    </div>
  );
}

export default function Contador({
  valor,
  onCambiar,
}: {
  valor: number;
  onCambiar: (valor: number) => void;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-titular">Cantidad</span>
      <ControlCantidad valor={valor} onCambiar={onCambiar} />
    </div>
  );
}
