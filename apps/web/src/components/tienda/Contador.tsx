import Icono from './Icono';

const MAXIMO = 20;
const BOTON =
  'presionable grid size-11 place-items-center rounded-full bg-relleno disabled:cursor-not-allowed disabled:text-tinta-2 disabled:opacity-60';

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
      <div role="group" aria-label="Cantidad" className="flex items-center gap-1">
        <button
          type="button"
          disabled={valor <= 1}
          onClick={() => onCambiar(valor - 1)}
          aria-label="Quitar uno"
          className={BOTON}
        >
          <Icono nombre="menos" />
        </button>
        <output aria-live="polite" className="min-w-9 text-center text-titular tabular-nums">
          {valor}
        </output>
        <button
          type="button"
          disabled={valor >= MAXIMO}
          onClick={() => onCambiar(valor + 1)}
          aria-label="Agregar uno"
          className={BOTON}
        >
          <Icono nombre="mas" />
        </button>
      </div>
    </div>
  );
}
