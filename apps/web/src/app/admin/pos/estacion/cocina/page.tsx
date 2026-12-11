'use client';

import PaginaEstacion from '@/components/pos/estacion/PaginaEstacion';
import Original from '@/app/admin/cocina/page';

export default function Pagina() {
  return (
    <PaginaEstacion titulo="Cocina">
      <Original />
    </PaginaEstacion>
  );
}
