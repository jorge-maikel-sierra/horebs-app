import type { ReactNode } from 'react';

/**
 * Lista a la izquierda y detalle a la derecha, igual que los chats del bot.
 * En celular se ve una a la vez: con un detalle abierto la lista se oculta.
 */
export default function Bandeja({
  etiqueta,
  lista,
  detalle,
  hayDetalle,
}: {
  etiqueta: string;
  lista: ReactNode;
  detalle: ReactNode;
  hayDetalle: boolean;
}) {
  return (
    <section
      aria-label={etiqueta}
      className="flex min-h-0 flex-1 overflow-hidden rounded-2xl border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] shadow-sm"
    >
      <div
        className={`min-h-0 w-full flex-col border-[color:var(--pos-borde)] lg:flex lg:w-[24rem] lg:shrink-0 lg:border-r lg:overflow-y-auto ${
          hayDetalle ? 'hidden' : 'flex'
        }`}
      >
        {lista}
      </div>
      <div
        className={`min-h-0 min-w-0 flex-1 flex-col lg:flex lg:overflow-y-auto ${
          hayDetalle ? 'flex' : 'hidden'
        }`}
      >
        {detalle}
      </div>
    </section>
  );
}
