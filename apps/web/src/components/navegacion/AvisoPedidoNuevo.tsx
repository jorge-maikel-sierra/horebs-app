'use client';

import { useState } from 'react';
import Link from 'next/link';
import { IconPedidos } from '@/components/admin-iconos';
import Icono from '@/components/tienda/Icono';
import { marcarTituloPedidos, type AlertasAdmin } from '@/lib/use-alertas-admin';

/** Aviso "entró un pedido por WhatsApp", visible desde cualquier página del panel. */
export default function AvisoPedidoNuevo({ aviso }: { aviso: AlertasAdmin['pedidoNuevo'] }) {
  const [descartadoEn, setDescartadoEn] = useState<number | null>(null);
  if (!aviso || aviso.en === descartadoEn) return null;

  function cerrar() {
    setDescartadoEn(aviso?.en ?? null);
    marcarTituloPedidos(0);
  }

  return (
    <div
      role="status"
      className="animate-fade-up fixed inset-x-4 bottom-[calc(var(--barra-inferior)+1rem)] z-50 flex items-center gap-3 rounded-tarjeta bg-superficie-alta p-3 pl-4 shadow-flota sm:left-auto sm:max-w-sm"
    >
      <span className="text-exito">
        <IconPedidos tamano={24} />
      </span>
      <p className="min-w-0 flex-1 text-apoyo font-semibold">
        {aviso.cantidad > 1
          ? `Entraron ${aviso.cantidad} pedidos por WhatsApp`
          : 'Entró un pedido por WhatsApp'}
      </p>
      <Link
        href="/admin/pedidos"
        onClick={cerrar}
        className="presionable grid min-h-11 place-items-center rounded-control bg-accion px-4 text-apoyo font-semibold text-sobre-accion"
      >
        Ver
      </Link>
      <button
        type="button"
        onClick={cerrar}
        aria-label="Cerrar aviso"
        className="presionable grid size-11 shrink-0 place-items-center rounded-full text-tinta-2"
      >
        <Icono nombre="cerrar" />
      </button>
    </div>
  );
}
