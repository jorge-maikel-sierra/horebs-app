import type { ReactNode } from 'react';

const ANCHOS = {
  /** Menú, inicio, checkout. */
  amplia: 'max-w-4xl',
  /** Textos largos y listas. */
  lectura: 'max-w-2xl',
  /** Formularios cortos. */
  angosta: 'max-w-md',
} as const;

/** Contenedor de toda página que ve el cliente: activa los tokens de la tienda. */
export default function Pagina({
  ancho = 'amplia',
  como: Etiqueta = 'div',
  children,
}: {
  ancho?: keyof typeof ANCHOS;
  como?: 'div' | 'article';
  children: ReactNode;
}) {
  return (
    <Etiqueta
      data-tienda
      className={`mx-auto ${ANCHOS[ancho]} px-4 pt-6 pb-8 font-sistema text-cuerpo text-tinta sm:px-6`}
    >
      {children}
    </Etiqueta>
  );
}
