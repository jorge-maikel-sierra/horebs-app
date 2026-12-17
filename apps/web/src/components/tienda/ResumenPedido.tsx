import type { ReactNode } from 'react';
import { formatPrecio } from '@/lib/formato';
import { TARJETA } from './estilos';

export type LineaResumen = { id: string; nombre: string; detalle: string; cantidad: number; subtotal: number };

/**
 * Lo que se va a pagar, con el domicilio como línea propia: el API lo suma al
 * pedido, así que el total de acá también, o el cliente ve una cifra y paga otra.
 */
export default function ResumenPedido({
  lineas,
  domicilio = 0,
  descuento,
  total,
  accion,
  children,
}: {
  lineas: LineaResumen[];
  /** 0 cuando es retiro en el local. */
  domicilio?: number;
  descuento?: { etiqueta: string; valor: number };
  total: number;
  accion?: ReactNode;
  children?: ReactNode;
}) {
  const subtotal = lineas.reduce((suma, l) => suma + l.subtotal, 0);
  return (
    <section aria-labelledby="titulo-resumen" className={`${TARJETA} p-5`}>
      <div className="flex min-h-11 items-center justify-between gap-3">
        <h2 id="titulo-resumen" className="text-titulo-hoja">
          Tu pedido
        </h2>
        {accion}
      </div>

      <ul className="mt-1">
        {lineas.map((l) => (
          <li key={l.id} className="flex justify-between gap-3 py-2">
            <span className="min-w-0 wrap-anywhere">
              <span className="block text-titular">
                <span className="tabular-nums">{l.cantidad} ×</span> {l.nombre}
              </span>
              <span className="block text-apoyo text-tinta-2">{l.detalle}</span>
            </span>
            <span className="shrink-0 text-titular tabular-nums">{formatPrecio(l.subtotal)}</span>
          </li>
        ))}
      </ul>

      <dl className="mt-2 border-t border-linea pt-3 text-apoyo tabular-nums">
        {subtotal !== total && (
          <div className="flex justify-between gap-3 py-0.5">
            <dt>Subtotal</dt>
            <dd>{formatPrecio(subtotal)}</dd>
          </div>
        )}
        {domicilio > 0 && (
          <div className="flex justify-between gap-3 py-0.5">
            <dt>Domicilio</dt>
            <dd>{formatPrecio(domicilio)}</dd>
          </div>
        )}
        {descuento && descuento.valor > 0 && (
          <div className="flex justify-between gap-3 py-0.5 text-exito">
            <dt>{descuento.etiqueta}</dt>
            <dd>−{formatPrecio(descuento.valor)}</dd>
          </div>
        )}
        <div className="mt-1 flex items-baseline justify-between gap-3">
          <dt className="text-titular">Total a pagar</dt>
          <dd className="text-titulo-hoja">{formatPrecio(total)}</dd>
        </div>
      </dl>
      {children}
    </section>
  );
}
