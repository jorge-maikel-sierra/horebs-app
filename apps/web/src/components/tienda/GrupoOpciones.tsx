import type { ReactNode } from 'react';
import Icono, { type NombreIcono } from './Icono';
import { MARCA_OPCION, OPCION, RADIO_NATIVO } from './estilos';

export type Opcion<T extends string> = {
  valor: T;
  nombre: string;
  icono: NombreIcono;
  /** Qué implica elegirla, a la vista antes de tocar. */
  detalle: ReactNode;
};

export default function GrupoOpciones<T extends string>({
  nombre,
  leyenda,
  opciones,
  valor,
  onCambiar,
}: {
  nombre: string;
  leyenda: string;
  opciones: Opcion<T>[];
  valor: T;
  onCambiar: (valor: T) => void;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-3 text-titulo-hoja">{leyenda}</legend>
      <div className="grid gap-2">
        {opciones.map((o) => (
          <label key={o.valor} className={`${OPCION} flex min-h-14 items-center gap-3 px-4 py-3`}>
            <input
              type="radio"
              name={nombre}
              value={o.valor}
              checked={o.valor === valor}
              onChange={() => onCambiar(o.valor)}
              className={RADIO_NATIVO}
            />
            <Icono nombre={o.icono} />
            <span className="min-w-0 flex-1">
              <span className="block text-titular">{o.nombre}</span>
              <span className="block text-apoyo text-tinta-2">{o.detalle}</span>
            </span>
            <span aria-hidden="true" className={MARCA_OPCION}>
              <Icono nombre="check" tamano={15} />
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
