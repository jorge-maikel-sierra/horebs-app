'use client';

import { useState, type MouseEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { trackViewItem } from '@/lib/analytics';
import { formatPrecio } from '@/lib/formato';
import { nombreVisible, precioDesde, type ProductoTienda } from '@/lib/menu-tienda';
import HojaProducto from './HojaProducto';

const FIRMA_DE_LA_CASA = 'pizza-horebs-especial';

export default function TarjetaProducto({
  producto,
  destacada = false,
}: {
  producto: ProductoTienda;
  destacada?: boolean;
}) {
  const [abierta, setAbierta] = useState(false);
  const desde = precioDesde(producto);
  const grande = destacada && Boolean(producto.imagen_url);
  const nombre = nombreVisible(producto);

  function abrir() {
    trackViewItem(producto);
    setAbierta(true);
  }

  // El enlace a la ficha queda para buscadores y para abrir en otra pestaña.
  function alTocarEnlace(e: MouseEvent) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    abrir();
  }

  const clasesEnlace = 'enlace-tarjeta text-left';

  return (
    <>
      <article
        className={`presionable relative flex rounded-tarjeta bg-superficie p-2 ${
          grande ? 'flex-col' : 'flex-row-reverse gap-3'
        }`}
      >
        {producto.imagen_url && (
          <div
            className={`relative shrink-0 overflow-hidden rounded-foto bg-relleno ${
              grande ? 'aspect-4/3 w-full' : 'size-[104px]'
            }`}
          >
            <Image
              src={producto.imagen_url}
              alt={`${producto.nombre} a domicilio en Riohacha`}
              fill
              preload={grande}
              sizes={grande ? '(min-width: 640px) 420px, 100vw' : '104px'}
              className="object-cover"
            />
            {grande && producto.slug === FIRMA_DE_LA_CASA && (
              <span className="absolute top-3 left-3 rounded-full bg-marca-sol px-2.5 py-1 text-nota text-sobre-sol">
                Firma de la casa
              </span>
            )}
          </div>
        )}
        <div
          className={`flex min-w-0 flex-1 flex-col gap-1 ${
            grande ? 'px-2 pt-3 pb-2' : 'justify-center py-2 pl-2'
          }`}
        >
          <h3 className={grande ? 'text-titulo-hoja' : 'text-titular'}>
            {producto.slug ? (
              <Link
                href={`/menu/${producto.slug}`}
                onClick={alTocarEnlace}
                aria-haspopup="dialog"
                className={clasesEnlace}
              >
                {nombre}
              </Link>
            ) : (
              <button
                type="button"
                onClick={abrir}
                aria-haspopup="dialog"
                className={clasesEnlace}
              >
                {nombre}
              </button>
            )}
          </h3>
          {producto.descripcion && (
            <p className="line-clamp-2 text-apoyo text-tinta-2">{producto.descripcion}</p>
          )}
          {desde && (
            <p className="text-titular tabular-nums">
              {desde.varia && <span className="text-apoyo text-tinta-2">Desde </span>}
              {formatPrecio(desde.precio)}
            </p>
          )}
        </div>
      </article>
      {abierta && <HojaProducto producto={producto} onCerrar={() => setAbierta(false)} />}
    </>
  );
}
