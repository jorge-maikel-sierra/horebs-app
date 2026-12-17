'use client';

import Aviso from '@/components/tienda/Aviso';
import { TEXTO_ESTADO } from '@/components/tienda/EstadoTienda';
import { useEstadoLocal } from '@/lib/estado-local';

/** Avisa antes de pedir que el local está cerrado. No bloquea: el pedido queda listo. */
export default function AvisoHorario() {
  const estado = useEstadoLocal();
  if (estado === null || estado === 'abierto') return null;
  return (
    <Aviso tono="aviso" titulo={TEXTO_ESTADO[estado]}>
      Puedes dejar tu pedido listo: lo preparamos cuando abramos.
    </Aviso>
  );
}
