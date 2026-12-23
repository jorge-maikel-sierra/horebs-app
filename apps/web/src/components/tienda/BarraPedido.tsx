'use client';

import Link from 'next/link';
import { useCart } from '@/lib/cart-context';
import { formatPrecio } from '@/lib/formato';

/**
 * Lo que llevas y cuánto suma, siempre a la vista. Va de última en la página:
 * al ser `sticky` se queda abajo mientras se ve el menú y nunca tapa el pie.
 */
export default function BarraPedido() {
  const { count, total } = useCart();
  const productos = `${count} ${count === 1 ? 'producto' : 'productos'}`;

  return (
    <>
      <p role="status" className="sr-only">
        {count > 0 && `Tu pedido: ${productos}, ${formatPrecio(total)}`}
      </p>
      {count > 0 && (
        <div className="material sticky bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-10 mx-auto mt-6 flex w-full max-w-[560px] items-center justify-between gap-4 rounded-hoja py-3 pr-3 pl-5">
          <p aria-hidden="true">
            <span className="block text-nota text-tinta-2">{productos}</span>
            <span className="text-titulo-hoja tabular-nums">{formatPrecio(total)}</span>
          </p>
          <Link
            href="/carrito"
            className="presionable grid min-h-[50px] place-items-center rounded-control bg-accion px-5 text-titular text-sobre-accion active:bg-accion-presionada"
          >
            Ver pedido
          </Link>
        </div>
      )}
    </>
  );
}
