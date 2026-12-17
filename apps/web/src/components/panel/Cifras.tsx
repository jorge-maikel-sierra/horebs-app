import type { ReactNode } from 'react';

export type Cifra = { etiqueta: string; valor: ReactNode; nota?: ReactNode };

/** Cifras de contexto en una sola tarjeta: se leen de un vistazo, sin competir con la lista de abajo. */
export default function Cifras({ etiqueta, items }: { etiqueta: string; items: Cifra[] }) {
  return (
    <dl
      aria-label={etiqueta}
      className="grid grid-cols-2 gap-x-4 gap-y-5 rounded-tarjeta bg-superficie p-4 sm:p-5 lg:auto-cols-fr lg:grid-flow-col lg:grid-cols-none"
    >
      {items.map((c) => (
        <div key={c.etiqueta} className="flex min-w-0 flex-col">
          <dt className="text-nota text-tinta-2">{c.etiqueta}</dt>
          <dd className="text-titulo-hoja [overflow-wrap:anywhere] tabular-nums">{c.valor}</dd>
          {c.nota && <dd className="text-nota text-tinta-2">{c.nota}</dd>}
        </div>
      ))}
    </dl>
  );
}
