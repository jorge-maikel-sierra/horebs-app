'use client';

import { useState } from 'react';
import ModalConfirmar from '@/components/ModalConfirmar';
import { BOTON_PELIGRO } from '@/components/formulario/estilos';
import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';
import { formatHora, formatPrecio } from '@/lib/formato';
import { estadoSalon, notasSinMesa, type PedidoSalon } from '@/lib/salon';

/** Un pedido de mesa: qué lleva, cómo va y cuánto es. */
export default function FichaPedido({
  pedido: p,
  conMesa = false,
  onCancelado,
}: {
  pedido: PedidoSalon;
  /** true en la lista general; dentro de una mesa el nombre ya está arriba. */
  conMesa?: boolean;
  onCancelado: () => void;
}) {
  const [confirmando, setConfirmando] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const estado = estadoSalon(p);
  const notas = notasSinMesa(p);

  async function cancelar() {
    setCancelando(true);
    setError(null);
    const res = await adminFetch(`/admin/salon/pedidos/${p.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ estado: 'cancelado' }),
    }).catch(() => null);
    if (!res?.ok) {
      setError(res ? await leerErrorApi(res, 'No se pudo cancelar.') : 'Sin conexión. Inténtalo de nuevo.');
    }
    setCancelando(false);
    setConfirmando(false);
    onCancelado();
  }

  return (
    <article>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {conMesa && <h2 className="truncate text-titular">{p.mesa}</h2>}
          <p className="text-nota text-tinta-2">
            {formatHora(p.created_at)} · {p.cliente}
          </p>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-nota ${estado.tono}`}>{estado.texto}</span>
      </div>
      <ul className="mt-3 space-y-1 text-apoyo">
        {p.items.map((i, n) => (
          <li key={n} className="flex gap-2">
            <span className="shrink-0 font-semibold tabular-nums">{i.cantidad}×</span>
            <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
              {i.producto_nombre}
              {i.variante_nombre && <span className="text-tinta-2"> {i.variante_nombre}</span>}
            </span>
            <span className="shrink-0 text-tinta-2 tabular-nums">
              {formatPrecio(i.precio_unitario * i.cantidad)}
            </span>
          </li>
        ))}
      </ul>
      {notas && (
        <p className="mt-3 rounded-foto bg-aviso-suave px-3 py-2 text-nota whitespace-pre-line text-aviso [overflow-wrap:anywhere]">
          {notas}
        </p>
      )}
      <p className="mt-3 flex items-end justify-between border-t border-linea pt-3">
        <span className="text-apoyo text-tinta-2">Total</span>
        <span className="text-titulo-hoja tabular-nums">{formatPrecio(p.total)}</span>
      </p>
      {p.puede_cancelar && (
        <button type="button" onClick={() => setConfirmando(true)} className={`${BOTON_PELIGRO} mt-3 w-full`}>
          Cancelar pedido
        </button>
      )}
      {error && (
        <p role="alert" className="mt-2 text-apoyo text-peligro">
          {error}
        </p>
      )}
      {confirmando && (
        <ModalConfirmar
          titulo="¿Cancelar este pedido?"
          descripcion={`Sale de la cocina y ${p.mesa} deja de deber ${formatPrecio(p.total)}.`}
          textoConfirmar="Cancelar pedido"
          textoCancelar="Volver"
          peligro
          cargando={cancelando}
          onConfirmar={() => void cancelar()}
          onCancelar={() => setConfirmando(false)}
        />
      )}
    </article>
  );
}
