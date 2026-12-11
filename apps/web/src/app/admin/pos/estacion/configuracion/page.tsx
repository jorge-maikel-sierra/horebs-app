'use client';

import PaginaEstacion from '@/components/pos/estacion/PaginaEstacion';
import Original from '@/app/admin/configuracion/page';

export default function Pagina() {
  return (
    <PaginaEstacion titulo="Configuración">
      <Original />
    </PaginaEstacion>
  );
}
