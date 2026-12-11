'use client';

import PaginaEstacion from '@/components/pos/estacion/PaginaEstacion';
import Original from '@/app/admin/pedidos/page';

export default function Pagina() {
  return (
    <PaginaEstacion titulo="Pedidos">
      <Original />
    </PaginaEstacion>
  );
}
