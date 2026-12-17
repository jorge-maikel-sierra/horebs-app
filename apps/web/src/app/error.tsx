'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import Pagina from '@/components/tienda/Pagina';
import Vacio from '@/components/tienda/Vacio';
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO } from '@/components/tienda/estilos';

export default function ErrorBoundary({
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
    <Pagina ancho="lectura">
      <Vacio
        icono="alerta"
        titulo="Algo salió mal"
        accion={
          <>
            <button type="button" onClick={reset} className={BOTON_PRINCIPAL}>
              Intentar de nuevo
            </button>
            <Link href="/" className={BOTON_SECUNDARIO}>
              Ir al inicio
            </Link>
          </>
        }
      >
        No pudimos cargar esta página. Lo que tienes en tu pedido sigue guardado.
      </Vacio>
    </Pagina>
  );
}
