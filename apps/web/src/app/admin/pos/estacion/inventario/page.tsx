'use client';

import PaginaEstacion from '@/components/pos/estacion/PaginaEstacion';
import Original from '@/app/admin/inventario/page';

export default function Pagina() {
  return (
    <PaginaEstacion titulo="Inventario">
      <Original />
    </PaginaEstacion>
  );
}
