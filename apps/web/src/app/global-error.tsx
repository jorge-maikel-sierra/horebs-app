'use client';

import { useEffect } from 'react';
import Pagina from '@/components/tienda/Pagina';
import Vacio from '@/components/tienda/Vacio';
import { BOTON_PRINCIPAL } from '@/components/tienda/estilos';
import './globals.css';

/**
 * Solo entra en juego si el propio layout raíz revienta — Next exige que
 * este archivo traiga su <html>/<body> porque reemplaza el layout entero.
 */
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // eslint-disable-next-line no-console
    console.error(error);
  }, [error]);

  return (
    <html lang="es">
      <body>
        <Pagina ancho="lectura">
          <Vacio
            icono="alerta"
            titulo="Algo salió mal"
            accion={
              <button type="button" onClick={reset} className={BOTON_PRINCIPAL}>
                Intentar de nuevo
              </button>
            }
          >
            No pudimos cargar el sitio. Espera un momento y vuelve a intentar.
          </Vacio>
        </Pagina>
      </body>
    </html>
  );
}
