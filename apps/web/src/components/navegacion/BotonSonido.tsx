'use client';

import { useState } from 'react';
import { IconSilencio, IconSonido } from '@/components/admin-iconos';
import { CLAVE_SONIDO_PEDIDOS, sonidoPedidosActivo } from '@/lib/use-alertas-admin';

/**
 * Activa o silencia los sonidos del panel: los mensajes del chat, el pedido
 * nuevo de WhatsApp y el "tic" de los controles en teléfono (lib/retroalimentacion).
 */
export default function BotonSonido({
  className,
  conTexto = false,
}: {
  className: string;
  conTexto?: boolean;
}) {
  const [activo, setActivo] = useState(sonidoPedidosActivo);
  const texto = activo ? 'Sonidos activados' : 'Sonidos silenciados';

  function alternar() {
    const siguiente = !activo;
    setActivo(siguiente);
    try {
      localStorage.setItem(CLAVE_SONIDO_PEDIDOS, siguiente ? '1' : '0');
    } catch {
      // Sin localStorage la preferencia dura hasta recargar.
    }
  }

  return (
    <button
      type="button"
      onClick={alternar}
      aria-pressed={activo}
      aria-label={conTexto ? undefined : 'Sonidos del panel'}
      title={conTexto ? undefined : texto}
      className={className}
    >
      {activo ? <IconSonido tamano={20} /> : <IconSilencio tamano={20} />}
      {conTexto && texto}
    </button>
  );
}
