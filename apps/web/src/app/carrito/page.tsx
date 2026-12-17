'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ControlCantidad } from '@/components/tienda/Contador';
import Icono from '@/components/tienda/Icono';
import Pagina from '@/components/tienda/Pagina';
import Vacio from '@/components/tienda/Vacio';
import { BOTON_PRINCIPAL, BOTON_TEXTO, TARJETA } from '@/components/tienda/estilos';
import { useCart } from '@/lib/cart-context';
import { formatPrecio } from '@/lib/formato';

export default function CarritoPage() {
  const { items, updateCantidad, removeItem, clear, total } = useCart();

  if (items.length === 0) {
    return (
      <Pagina ancho="lectura">
        <Vacio
          icono="bolsa"
          titulo="Tu pedido está vacío"
          accion={
            <Link href="/catalogo" className={BOTON_PRINCIPAL}>
              Ver el menú
            </Link>
          }
        >
          Elige una pizza, su tamaño y cuántas quieres. Aquí la revisas antes de pedir.
        </Vacio>
      </Pagina>
    );
  }

  return (
    <Pagina ancho="lectura">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-titulo-grande">Tu pedido</h1>
        <button type="button" onClick={clear} className={`${BOTON_TEXTO} -mr-3`}>
          Vaciar
        </button>
      </div>

      <ul className={`${TARJETA} mt-4 px-4`}>
        {items.map((item) => (
          <li
            key={item.varianteId}
            className="flex gap-3 border-t border-linea py-4 first:border-t-0"
          >
            {item.imagenUrl && (
              <span className="relative size-[72px] shrink-0 overflow-hidden rounded-foto bg-relleno">
                <Image src={item.imagenUrl} alt="" fill sizes="72px" className="object-cover" />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <h2 className="text-titular">{item.productoNombre}</h2>
              <p className="text-apoyo text-tinta-2">{item.varianteNombre}</p>
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <ControlCantidad
                  valor={item.cantidad}
                  nombre={`${item.productoNombre} ${item.varianteNombre}`}
                  onCambiar={(cantidad) => updateCantidad(item.varianteId, cantidad)}
                  onQuitar={() => removeItem(item.varianteId)}
                />
                <p className="text-titular tabular-nums">
                  {formatPrecio(item.precio * item.cantidad)}
                </p>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <Link href="/catalogo" className={`${BOTON_TEXTO} mt-2 -ml-1`}>
        <Icono nombre="mas" tamano={18} />
        Agregar algo más
      </Link>

      <div className="material sticky bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-10 mt-6 flex items-center justify-between gap-4 rounded-hoja py-3 pr-3 pl-5">
        <p>
          <span className="block text-nota text-tinta-2">Total sin domicilio</span>
          <span className="text-titulo-hoja tabular-nums">{formatPrecio(total)}</span>
        </p>
        <Link href="/checkout" className={BOTON_PRINCIPAL}>
          Continuar
        </Link>
      </div>
    </Pagina>
  );
}
