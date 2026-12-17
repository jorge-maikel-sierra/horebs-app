import { useId } from 'react';
import { formatPrecio } from '@/lib/formato';
import {
  TAMANOS,
  esAdicional,
  leyendaOpciones,
  nombreOpcion,
  precioVigente,
  seVendePorTamano,
  variantesOrdenadas,
  type ProductoTienda,
  type Variante,
} from '@/lib/menu-tienda';
import Disco from './Disco';
import Icono from './Icono';
import { MARCA_OPCION, OPCION, RADIO_NATIVO } from './estilos';

function Precio({ variante }: { variante: Variante }) {
  return (
    <span className="text-titular whitespace-nowrap tabular-nums">
      {variante.precio_oferta !== null && (
        <s className="mr-1.5 text-nota text-tinta-2">{formatPrecio(variante.precio)}</s>
      )}
      {formatPrecio(precioVigente(variante))}
    </span>
  );
}

export default function OpcionesProducto({
  producto,
  valor,
  onCambiar,
}: {
  producto: ProductoTienda;
  valor: string | null;
  onCambiar: (varianteId: string) => void;
}) {
  const grupo = useId();
  const variantes = variantesOrdenadas(producto);
  const porTamano = seVendePorTamano(producto);

  return (
    <fieldset className="min-w-0">
      <legend className="mb-3 text-titular">{leyendaOpciones(producto)}</legend>
      <div className={porTamano ? 'grid grid-cols-3 gap-2' : 'grid gap-2'}>
        {variantes.map((v) => {
          const tamano = TAMANOS.find((t) => porTamano && t.nombre === v.nombre);
          const radio = (
            <input
              type="radio"
              name={grupo}
              value={v.id}
              checked={valor === v.id}
              onChange={() => onCambiar(v.id)}
              className={RADIO_NATIVO}
            />
          );
          return tamano ? (
            <label
              key={v.id}
              className={`${OPCION} flex flex-col items-center gap-1 px-1 py-3 text-center`}
            >
              {radio}
              <Disco
                cm={tamano.cm}
                porciones={tamano.porciones}
                className="fill-relleno stroke-linea-control group-has-checked:fill-marca-sol group-has-checked:stroke-accion"
              />
              <span className="text-titular">{v.nombre}</span>
              {!esAdicional(producto) && (
                <span className="text-nota text-tinta-2">
                  {tamano.porciones} porciones
                  <br />
                  {tamano.cm} cm
                </span>
              )}
              <Precio variante={v} />
            </label>
          ) : (
            <label key={v.id} className={`${OPCION} flex min-h-14 items-center gap-3 px-4 py-2`}>
              {radio}
              <span className="min-w-0 flex-1 text-titular">{nombreOpcion(v)}</span>
              <Precio variante={v} />
              <span aria-hidden="true" className={MARCA_OPCION}>
                <Icono nombre="check" tamano={15} />
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
