'use client';

import { Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import EstadoVacio from '@/components/EstadoVacio';
import { BOTON_SECUNDARIO, PAGINA } from '@/components/formulario/estilos';
import TomarPedido from '@/components/salon/TomarPedido';

function PedidoDeMesa() {
  const mesa = useSearchParams().get('mesa')?.trim();
  if (mesa) return <TomarPedido key={mesa} mesa={mesa} />;
  return (
    <div className={PAGINA}>
      <EstadoVacio
        accion={
          <Link href="/admin/mesas" className={BOTON_SECUNDARIO}>
            Ver las mesas
          </Link>
        }
      >
        Elige primero la mesa.
      </EstadoVacio>
    </div>
  );
}

export default function PedidoDeMesaPage() {
  return (
    <Suspense>
      <PedidoDeMesa />
    </Suspense>
  );
}
