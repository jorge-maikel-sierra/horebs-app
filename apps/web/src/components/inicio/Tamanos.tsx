import Disco from '@/components/tienda/Disco';
import { TARJETA } from '@/components/tienda/estilos';
import { formatPrecio } from '@/lib/formato';
import { precioDesdePorTamano, type ProductoTienda } from '@/lib/menu-tienda';

/** Los tres tamaños dibujados a escala: la duda más común antes de pedir. */
export default function Tamanos({ productos }: { productos: ProductoTienda[] }) {
  return (
    <section aria-labelledby="titulo-tamanos" className="mt-10">
      <h2 id="titulo-tamanos" className="text-titulo-hoja">
        ¿Qué tamaño pido?
      </h2>
      <div className={`${TARJETA} mt-3 px-2 py-5 sm:px-6`}>
        <ul className="grid grid-cols-3 items-end">
          {precioDesdePorTamano(productos).map((t) => (
            <li key={t.nombre} className="flex flex-col items-center text-center">
              <Disco
                cm={t.cm}
                porciones={t.porciones}
                tamano={112}
                className="h-auto w-full max-w-28 fill-marca-sol stroke-accion"
              />
              <span className="mt-2 text-titular">{t.nombre}</span>
              <span className="text-nota text-tinta-2">
                {t.porciones} porciones
                <br />
                {t.cm} cm
              </span>
              {t.desde !== null && (
                <span className="mt-1 text-apoyo tabular-nums">
                  Desde <span className="font-semibold">{formatPrecio(t.desde)}</span>
                </span>
              )}
            </li>
          ))}
        </ul>
        <p className="mx-2 mt-5 border-t border-linea pt-4 text-apoyo text-tinta-2">
          <span className="font-semibold text-tinta">¿No se ponen de acuerdo?</span> Pídela mitad y
          mitad por WhatsApp, en cualquier tamaño. Se cobra el sabor de mayor valor.
        </p>
      </div>
    </section>
  );
}
