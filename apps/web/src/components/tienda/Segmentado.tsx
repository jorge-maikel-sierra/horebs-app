import { useId } from 'react';
import { RADIO_NATIVO } from './estilos';

/** Cambia entre dos o tres vistas de la misma pantalla. */
export default function Segmentado<T extends string>({
  etiqueta,
  opciones,
  valor,
  onCambiar,
}: {
  etiqueta: string;
  opciones: { valor: T; texto: string }[];
  valor: T;
  onCambiar: (valor: T) => void;
}) {
  const grupo = useId();
  const elegida = opciones.findIndex((o) => o.valor === valor);
  return (
    <div
      role="radiogroup"
      aria-label={etiqueta}
      className="relative grid auto-cols-fr grid-flow-col rounded-full bg-relleno p-1"
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-1 left-1 rounded-full bg-pastilla shadow-(--sombra-pastilla) transition-transform duration-350 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
        style={{
          width: `calc((100% - 0.5rem) / ${opciones.length})`,
          transform: `translateX(${elegida * 100}%)`,
        }}
      />
      {opciones.map((o) => (
        <label
          key={o.valor}
          className="relative grid min-h-11 place-items-center rounded-full px-3 text-center text-apoyo text-tinta-2 has-checked:font-semibold has-checked:text-tinta has-focus-visible:outline-3 has-focus-visible:outline-foco"
        >
          <input
            type="radio"
            name={grupo}
            value={o.valor}
            checked={o.valor === valor}
            onChange={() => onCambiar(o.valor)}
            className={RADIO_NATIVO}
          />
          {o.texto}
        </label>
      ))}
    </div>
  );
}
