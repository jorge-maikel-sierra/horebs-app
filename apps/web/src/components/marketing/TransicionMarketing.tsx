import { ViewTransition, type ReactNode } from 'react';

const DIRECCION = { 'mk-adelante': 'mk-adelante', 'mk-atras': 'mk-atras', default: 'none' };

/**
 * Envuelve cada página de Marketing (no el layout: ahí la entrada y la salida
 * nunca se disparan). Cambiar de pestaña dentro de una página no la anima.
 */
export default function TransicionMarketing({ children }: { children: ReactNode }) {
  return (
    <ViewTransition enter={DIRECCION} exit={DIRECCION} default="none">
      <div>{children}</div>
    </ViewTransition>
  );
}
