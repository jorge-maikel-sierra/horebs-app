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
import Icono from './Icono';

const CENTRO = 32;
const RADIO_MAYOR = 30;
const CM_MAYOR = Math.max(...TAMANOS.map((t) => t.cm));

const OPCION =
  'presionable group relative cursor-pointer rounded-control bg-superficie ring-1 ring-linea-control ring-inset has-checked:bg-acento-suave has-checked:ring-2 has-checked:ring-acento-tinta has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-foco';
const RADIO_NATIVO = 'absolute inset-0 m-0 size-full cursor-pointer opacity-0';

/** Pizza vista desde arriba, a escala real entre tamaños y con sus cortes. */
function Disco({ cm, porciones }: { cm: number; porciones: number }) {
  const r = RADIO_MAYOR * (cm / CM_MAYOR);
  return (
    <svg
      viewBox="0 0 64 64"
      width="64"
      height="64"
      aria-hidden="true"
      className="fill-relleno stroke-linea-control group-has-checked:fill-marca-sol group-has-checked:stroke-accion"
    >
      <circle cx={CENTRO} cy={CENTRO} r={r} strokeWidth="1.5" />
      {Array.from({ length: porciones / 2 }, (_, i) => (
        <line
          key={i}
          x1={CENTRO - r}
          y1={CENTRO}
          x2={CENTRO + r}
          y2={CENTRO}
          transform={`rotate(${(360 / porciones) * i} ${CENTRO} ${CENTRO})`}
        />
      ))}
    </svg>
  );
}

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
              <Disco cm={tamano.cm} porciones={tamano.porciones} />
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
              <span
                aria-hidden="true"
                className="grid size-6 place-items-center rounded-full text-transparent ring-1 ring-linea-control ring-inset group-has-checked:bg-accion group-has-checked:text-sobre-accion group-has-checked:ring-0"
              >
                <Icono nombre="check" tamano={15} />
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
