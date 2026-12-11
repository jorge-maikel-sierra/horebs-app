'use client';

import PaginaEstacion from '@/components/pos/estacion/PaginaEstacion';
import Original from '@/app/admin/clientes/page';

export default function Pagina() {
  return (
    <PaginaEstacion titulo="Clientes">
      <Original />
    </PaginaEstacion>
  );
}
