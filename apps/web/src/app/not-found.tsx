import type { Metadata } from 'next';
import Link from 'next/link';
import Pagina from '@/components/tienda/Pagina';
import Vacio from '@/components/tienda/Vacio';
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO } from '@/components/tienda/estilos';

export const metadata: Metadata = { title: 'Página no encontrada | Pizzería Horebs' };

export default function NotFound() {
  return (
    <Pagina ancho="lectura">
      <Vacio
        icono="alerta"
        titulo="Esta página no existe"
        accion={
          <>
            <Link href="/catalogo" className={BOTON_PRINCIPAL}>
              Ver el menú
            </Link>
            <Link href="/" className={BOTON_SECUNDARIO}>
              Ir al inicio
            </Link>
          </>
        }
      >
        Puede que el enlace haya cambiado o que ese producto ya no esté en el menú.
      </Vacio>
    </Pagina>
  );
}
