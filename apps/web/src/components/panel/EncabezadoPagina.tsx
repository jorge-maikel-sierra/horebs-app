import type { ReactNode } from 'react';

/**
 * Encabezado de toda página del panel. En teléfono el nombre ya está en la
 * barra de arriba: `data-titulo-pagina` evita que se lea dos veces.
 */
export default function EncabezadoPagina({
  titulo,
  detalle,
  accion,
}: {
  titulo: string;
  /** Un dato del momento ("3 pendientes") antes que una explicación. */
  detalle?: ReactNode;
  accion?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
      <div className="min-w-0">
        <h1 data-titulo-pagina className="text-titulo-hoja sm:text-titulo-grande">
          {titulo}
        </h1>
        {detalle && <p className="mt-0.5 text-apoyo text-tinta-2">{detalle}</p>}
      </div>
      {accion && <div className="flex min-w-0 flex-wrap items-center gap-2">{accion}</div>}
    </header>
  );
}
