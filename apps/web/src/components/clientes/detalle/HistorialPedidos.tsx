'use client';

import { useState } from 'react';
import { BOTON_SECUNDARIO, TARJETA } from '@/components/formulario/estilos';
import { CANAL_LABEL, MODALIDAD_LABEL } from '@/lib/pedidos-busqueda';
import { formatPrecio } from '@/lib/formato';
import {
  productosFavoritos,
  valorFrecuente,
  type PedidoCliente,
} from '@/lib/clientes-directorio';

const POR_LOTE = 8;

const FECHA = new Intl.DateTimeFormat('es-CO', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'America/Bogota',
});

const ESTADO: Record<string, { texto: string; clase: string }> = {
  entregado: {
    texto: 'Entregado',
    clase:
      'bg-exito-suave text-exito',
  },
  cancelado: {
    texto: 'Cancelado',
    clase: 'bg-peligro-suave text-peligro',
  },
  pendiente: {
    texto: 'Pendiente',
    clase:
      'bg-aviso-suave text-aviso',
  },
  confirmado: {
    texto: 'Confirmado',
    clase: 'bg-relleno text-tinta',
  },
  en_preparacion: {
    texto: 'En preparación',
    clase: 'bg-acento-suave text-acento-tinta',
  },
  en_camino: {
    texto: 'En camino',
    clase: 'bg-acento-suave text-acento-tinta',
  },
};

const ETIQUETA_PAGO: Record<string, string> = {
  efectivo: 'Efectivo',
  transferencia: 'Transferencia',
  tarjeta: 'Tarjeta',
  mixto: 'Efectivo + transferencia',
};

function fechaCorta(iso: string) {
  return FECHA.format(new Date(iso));
}

/** Lo que más pide, cómo paga y cómo recibe: se calcula del propio historial. */
function Preferencias({ pedidos }: { pedidos: PedidoCliente[] }) {
  const favoritos = productosFavoritos(pedidos);
  const pago = valorFrecuente(pedidos, 'metodo_pago');
  const modalidad = valorFrecuente(pedidos, 'modalidad');
  if (favoritos.length === 0) return null;

  return (
    <section className={TARJETA} aria-label="Preferencias del cliente">
      <h2 className="text-titular">
        Lo que más pide
      </h2>
      <ul className="mt-3 flex flex-wrap gap-2">
        {favoritos.map((f) => (
          <li
            key={f.nombre}
            className="inline-flex items-center gap-2 rounded-full bg-relleno px-3 py-1.5 text-apoyo"
          >
            {f.nombre}
            <span className="text-nota text-tinta-2 tabular-nums">
              ×{f.cantidad}
            </span>
          </li>
        ))}
      </ul>
      {(pago || modalidad) && (
        <p className="mt-3 text-apoyo text-tinta-2">
          {pago && (
            <>
              Suele pagar con{' '}
              <strong className="text-titular">
                {(ETIQUETA_PAGO[pago.valor] ?? pago.valor).toLowerCase()}
              </strong>{' '}
              ({pago.pct} %)
            </>
          )}
          {pago && modalidad && ' · '}
          {modalidad && (
            <>
              pide{' '}
              <strong className="text-titular">
                {(
                  MODALIDAD_LABEL[modalidad.valor] ?? modalidad.valor
                ).toLowerCase()}
              </strong>{' '}
              ({modalidad.pct} %)
            </>
          )}
          .
        </p>
      )}
    </section>
  );
}

export default function HistorialPedidos({
  pedidos,
  totalPedidos,
}: {
  /** null = no se pudo cargar. */
  pedidos: PedidoCliente[] | null;
  totalPedidos: number;
}) {
  const [visibles, setVisibles] = useState(POR_LOTE);

  if (pedidos === null) {
    return (
      <section className={TARJETA}>
        <h2 className="text-titular">
          Pedidos
        </h2>
        <p className="mt-2 text-apoyo text-peligro">
          No se pudo cargar el historial de pedidos.
        </p>
      </section>
    );
  }

  const lista = pedidos.slice(0, visibles);

  return (
    <div className="space-y-4">
      <Preferencias pedidos={pedidos} />

      <section className={TARJETA} aria-labelledby="titulo-historial-pedidos">
        <div className="flex items-baseline justify-between gap-3">
          <h2
            id="titulo-historial-pedidos"
            className="text-titular"
          >
            Pedidos
          </h2>
          <span className="text-nota text-tinta-2 tabular-nums">
            {totalPedidos} en total
          </span>
        </div>

        {pedidos.length === 0 ? (
          <p className="mt-2 text-apoyo text-tinta-2">
            Este cliente todavía no tiene pedidos.
          </p>
        ) : (
          <ol className="mt-2 divide-y divide-linea">
            {lista.map((p) => {
              const estado = ESTADO[p.estado] ?? {
                texto: p.estado.replace(/_/g, ' '),
                clase:
                  'bg-relleno text-tinta-2',
              };
              return (
                <li
                  key={p.id}
                  className="py-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-apoyo font-semibold text-tinta">
                        {fechaCorta(p.created_at)}
                      </p>
                      <p className="text-nota text-tinta-2">
                        #{p.id.slice(0, 8)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-titular tabular-nums">
                        {formatPrecio(p.total)}
                      </p>
                      {p.costo_domicilio > 0 && (
                        <p className="text-nota text-tinta-2">
                          incl. {formatPrecio(p.costo_domicilio)} domicilio
                        </p>
                      )}
                    </div>
                  </div>

                  {p.items.length > 0 && (
                    <ul className="mt-2.5 space-y-0.5 text-apoyo text-tinta-2">
                      {p.items.map((it, k) => (
                        <li key={`${it.nombre}-${k}`} className="flex gap-2">
                          <span className="w-7 shrink-0 text-right font-semibold tabular-nums text-tinta-2">
                            {it.cantidad}×
                          </span>
                          <span className="min-w-0 [overflow-wrap:anywhere]">
                            {it.nombre}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}

                  <div className="mt-3 flex flex-wrap items-center gap-1.5 text-nota">
                    <span
                      className={`rounded-full px-2 py-0.5 ${estado.clase}`}
                    >
                      {estado.texto}
                    </span>
                    <span className="text-tinta-2">
                      {[
                        CANAL_LABEL[p.canal] ?? p.canal,
                        MODALIDAD_LABEL[p.modalidad] ?? p.modalidad,
                        ETIQUETA_PAGO[p.metodo_pago] ?? p.metodo_pago,
                      ].join(' · ')}
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        {pedidos.length > visibles && (
          <button
            type="button"
            onClick={() => setVisibles((v) => v + POR_LOTE)}
            className={`${BOTON_SECUNDARIO} mt-2 w-full`}
          >
            Ver más pedidos ({pedidos.length - visibles} restantes)
          </button>
        )}
        {pedidos.length < totalPedidos && (
          <p className="mt-3 text-nota text-tinta-2">
            Se muestran los {pedidos.length} pedidos más recientes.
          </p>
        )}
      </section>
    </div>
  );
}
