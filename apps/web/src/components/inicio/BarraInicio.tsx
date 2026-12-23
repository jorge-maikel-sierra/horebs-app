'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import BarraPedido from '@/components/tienda/BarraPedido';
import { BOTON_PRINCIPAL } from '@/components/tienda/estilos';
import { useCart } from '@/lib/cart-context';

/**
 * El siguiente paso, siempre a un toque. Con productos, la misma barra del
 * menú. Sin ellos, en teléfono, un botón al menú cuando la portada (que ya
 * trae el suyo) salió de pantalla.
 */
export default function BarraInicio({ idPortada }: { idPortada: string }) {
  const { count } = useCart();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const portada = document.getElementById(idPortada);
    if (!portada) return;
    // Se oculta otra vez al llegar al footer: ahí ya están los contactos y
    // la barra taparía su última línea.
    const footer = document.querySelector('footer');
    const enPantalla = new Map<Element, boolean>();
    const observer = new IntersectionObserver((entries) => {
      for (const e of entries) enPantalla.set(e.target, e.isIntersecting);
      setVisible(!enPantalla.get(portada) && !(footer && enPantalla.get(footer)));
    });
    observer.observe(portada);
    if (footer) observer.observe(footer);
    return () => observer.disconnect();
  }, [idPortada]);

  if (count > 0) return <BarraPedido />;

  return (
    <div
      // Fuera de pantalla no se puede enfocar ni la anuncian los lectores.
      inert={!visible}
      className={`fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-10 transition-transform duration-300 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none sm:hidden ${
        visible ? 'translate-y-0' : 'translate-y-[calc(100%+2rem)]'
      }`}
    >
      <Link href="/catalogo" className={`${BOTON_PRINCIPAL} w-full shadow-flota`}>
        Arma tu pedido
      </Link>
    </div>
  );
}
