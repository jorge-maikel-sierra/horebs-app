'use client';

import { useId, useState, type ReactNode } from 'react';
import { TARJETA } from '@/components/formulario/estilos';

/**
 * Sección que arranca cerrada y muestra un resumen en el encabezado. El
 * contenido sigue montado cuando está cerrado: algunos hijos cargan datos que
 * el resto de la pantalla necesita (p. ej. la lista de domiciliarios).
 */
export default function PlegableAjustes({
  titulo,
  resumen,
  children,
}: {
  titulo: string;
  resumen?: string;
  children: ReactNode;
}) {
  const uid = useId();
  const [abierto, setAbierto] = useState(false);
  return (
    <section className={`${TARJETA} !p-0`}>
      <button
        type="button"
        id={`${uid}-b`}
        aria-expanded={abierto}
        aria-controls={`${uid}-c`}
        onClick={() => setAbierto((v) => !v)}
        className="flex min-h-12 w-full items-center gap-2 px-4 py-2 text-left"
      >
        <span className="text-titular">{titulo}</span>
        {resumen && (
          <span className="text-apoyo text-tinta-2 tabular-nums">
            {resumen}
          </span>
        )}
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className={`ml-auto h-5 w-5 shrink-0 text-tinta-2 transition-transform ${abierto ? 'rotate-180' : ''}`}
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      <div
        id={`${uid}-c`}
        role="region"
        aria-labelledby={`${uid}-b`}
        hidden={!abierto}
        className="border-t border-linea px-4 pt-3 pb-4"
      >
        {children}
      </div>
    </section>
  );
}
