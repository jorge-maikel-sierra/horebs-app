'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { tiempoRelativo } from './utilidades';

/** Dibuja a sus hijos dentro de un hueco de otra parte del panel (barra superior). */
export function PortalEn({
  id,
  clase,
  children,
}: {
  id: string;
  clase?: string;
  children: ReactNode;
}) {
  const [destino, setDestino] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setDestino(document.getElementById(id));
  }, [id]);
  if (!destino) return null;
  return createPortal(clase ? <div className={clase}>{children}</div> : children, destino);
}

export default function EstadoVivo({
  error,
  actualizadoEn,
  ahora,
  className = 'flex',
}: {
  error: string | null;
  actualizadoEn: number | null;
  ahora: number;
  className?: string;
}) {
  return (
    <p
      className={`items-center gap-2 text-nota text-tinta-2 ${className}`}
      aria-live="off"
      title={
        'Si un cliente deja el pedido a medias, el bot le manda un ' +
        'recordatorio y, si sigue sin responder, una oferta.'
      }
    >
      <span
        aria-hidden="true"
        className={`h-2 w-2 rounded-full ${error ? 'bg-peligro' : 'bg-exito'}`}
      />
      {error
        ? 'Sin conexión'
        : actualizadoEn
          ? `En vivo · ${tiempoRelativo(new Date(actualizadoEn).toISOString(), ahora)}`
          : 'Conectando…'}
    </p>
  );
}
