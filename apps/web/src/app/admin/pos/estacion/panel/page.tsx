'use client';

import PaginaEstacion from '@/components/pos/estacion/PaginaEstacion';
import Original from '@/app/admin/page';

export default function Pagina() {
  return (
    <PaginaEstacion titulo="Panel e informes">
      <Original />
    </PaginaEstacion>
  );
}
