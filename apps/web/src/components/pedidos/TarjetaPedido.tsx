'use client';

import type { CSSProperties } from 'react';
import { formatPrecio } from '@/lib/formato';
import { CANAL_LABEL, MODALIDAD_LABEL } from '@/lib/pedidos-busqueda';
import { BOTON_AVANZAR, BOTON_COBRAR, BOTON_SECUNDARIO } from '@/components/formulario/estilos';
import MenuPedido from './MenuPedido';
import Resaltado from './Resaltado';
import { etiquetaItem, nombreDelCliente, type PedidoAdmin } from './tipos';

/** "2026-10-28T18:30:00-05:00" → "6:30 p. m." en hora de Bogotá. */
function horaReserva(iso: string) {
  return new Intl.DateTimeFormat('es-CO', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'America/Bogota',
  }).format(new Date(iso));
}

export function formatFecha(iso: string) {
  return new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Bogota',
  }).format(new Date(iso));
}

/** Una venta del POS enviada a cocina que todavía no se cobró. */
export function esPorCobrar(p: Pick<PedidoAdmin, 'pago_estado' | 'canal' | 'estado'>): boolean {
  return p.canal === 'pos' && p.pago_estado === 'pendiente' && p.estado !== 'cancelado';
}

/**
 * Próximo paso del pedido. En camino solo aplica a domicilio. Los pedidos
 * del bot de WhatsApp le avisan al cliente en cada cambio.
 */
export function siguienteEstado(
  p: Pick<PedidoAdmin, 'estado' | 'modalidad'>,
): { estado: string; texto: string } | null {
  switch (p.estado) {
    case 'pendiente':
      return { estado: 'confirmado', texto: 'Confirmar pedido' };
    case 'confirmado':
      return { estado: 'en_preparacion', texto: 'Pasar al horno' };
    case 'en_preparacion':
      return p.modalidad === 'domicilio'
        ? { estado: 'en_camino', texto: 'Salió a domicilio' }
        : { estado: 'entregado', texto: 'Marcar entregado' };
    case 'en_camino':
      return { estado: 'entregado', texto: 'Marcar entregado' };
    default:
      return null;
  }
}

const TONO_ESTADO: Record<string, string> = {
  pendiente: 'bg-aviso-suave text-aviso',
  confirmado: 'bg-aviso-suave text-aviso',
  en_preparacion: 'bg-acento-suave text-acento-tinta',
  en_camino: 'bg-relleno text-tinta',
  entregado: 'bg-exito-suave text-exito',
  cancelado: 'bg-peligro-suave text-peligro',
};

function Icono({ children }: { children: React.ReactNode }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

const IconLapiz = () => (<Icono><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" /></Icono>);
const IconBasura = () => (<Icono><path d="M3 6h18" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0-1 14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2L4 6" /></Icono>);
const IconDescargar = () => (<Icono><path d="M12 3v12m0 0-4-4m4 4 4-4" /><path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" /></Icono>);
const IconCancelar = () => (<Icono><circle cx="12" cy="12" r="9" /><path d="m15 9-6 6M9 9l6 6" /></Icono>);

const CHIP = 'rounded-full px-2.5 py-0.5 text-nota';

export const ESTADO_LABEL: Record<string, string> = {
  pendiente: 'Por confirmar',
  confirmado: 'Confirmado',
  en_preparacion: 'En preparación',
  en_camino: 'En camino',
  entregado: 'Entregado',
  cancelado: 'Cancelado',
};
export const PAGO_LABEL: Record<string, string> = {
  efectivo: 'Efectivo',
  transferencia: 'Transferencia',
  tarjeta: 'Tarjeta',
  mixto: 'Efectivo + transferencia',
};

export type AccionesTarjetaPedido = {
  onDetalle: () => void;
  onDescargar: () => void;
  onComprobante: () => void;
  onSiguiente: (estado: string) => void;
  onEditar: () => void;
  onEditarCliente: () => void;
  onCancelar: () => void;
  onEliminar: () => void;
  onCobrar: () => void;
};

export default function TarjetaPedido({
  pedido: p,
  indice,
  resaltar,
  coincidencias,
  esAdmin,
  cambiandoEstado,
  descargando,
  abriendoComprobante,
  acciones,
}: {
  pedido: PedidoAdmin;
  indice: number;
  resaltar: string[];
  coincidencias: { campo: string; texto: string }[];
  esAdmin: boolean;
  cambiandoEstado: boolean;
  descargando: boolean;
  abriendoComprobante: boolean;
  acciones: AccionesTarjetaPedido;
}) {
  const siguiente = siguienteEstado(p);
  const porCobrar = esPorCobrar(p);
  const corto = p.id.slice(0, 8);
  const opciones = [
    {
      etiqueta: 'Editar cliente',
      icono: <IconLapiz />,
      deshabilitada: !p.cliente.id,
      titulo: !p.cliente.id ? 'El cliente de este pedido fue eliminado' : undefined,
      onSelect: acciones.onEditarCliente,
    },
    {
      etiqueta: descargando ? 'Descargando…' : 'Descargar comprobante',
      icono: <IconDescargar />,
      deshabilitada: descargando,
      onSelect: acciones.onDescargar,
    },
    ...(siguiente ? [{ etiqueta: 'Cancelar pedido', icono: <IconCancelar />, peligro: true, onSelect: acciones.onCancelar }] : []),
    ...(esAdmin ? [{ etiqueta: 'Eliminar pedido', icono: <IconBasura />, peligro: true, onSelect: acciones.onEliminar }] : []),
  ];

  return (
    <article
      style={{ '--i': Math.min(indice, 8) } as CSSProperties}
      className="flex flex-col rounded-tarjeta bg-superficie p-4"
    >
      <div className="-mt-1.5 -mr-2 flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className={`${CHIP} ${TONO_ESTADO[p.estado] ?? TONO_ESTADO.pendiente}`}>
            {ESTADO_LABEL[p.estado] ?? p.estado.replaceAll('_', ' ')}
          </span>
          {porCobrar && <span className={`${CHIP} bg-marca-sol text-sobre-sol`}>Por cobrar</span>}
          {p.stock_status === 'pendiente' && (
            <span
              title="El descuento automático de stock falló para este pedido: revisa el inventario a mano."
              className={`${CHIP} bg-peligro-suave text-peligro`}
            >
              Revisar stock
            </span>
          )}
        </div>
        <MenuPedido etiqueta={`Más acciones del pedido #${corto}`} opciones={opciones} />
      </div>

      <div className="mt-1 min-w-0">
        <h2 className="truncate text-titular">
          <Resaltado texto={nombreDelCliente(p.cliente)} terminos={resaltar} />
        </h2>
        <p className="text-nota text-tinta-2">
          {CANAL_LABEL[p.canal] ?? p.canal} · {formatFecha(p.created_at)}
        </p>
        <p className="text-nota text-tinta-2 tabular-nums">
          {p.cliente.telefono ? (
            <Resaltado texto={p.cliente.telefono} terminos={resaltar} />
          ) : (
            'Sin teléfono'
          )}{' '}
          · #<Resaltado texto={corto} terminos={resaltar} />
        </p>
      </div>

      <ul className="mt-3 flex-1 space-y-0.5 text-apoyo">
        {p.items.slice(0, 4).map((i, idx) => (
          <li key={i.variante_id ?? idx} className="flex gap-2">
            <span className="shrink-0 font-semibold tabular-nums">{i.cantidad}×</span>
            <span className="min-w-0 [overflow-wrap:anywhere]">
              <Resaltado texto={etiquetaItem(i)} terminos={resaltar} />
            </span>
          </li>
        ))}
        {p.items.length > 4 && <li className="text-tinta-2">y {p.items.length - 4} más</li>}
      </ul>

      {p.notas && (
        <p className="mt-3 rounded-foto bg-aviso-suave px-3 py-2 text-nota whitespace-pre-line text-aviso [overflow-wrap:anywhere]">
          {p.notas}
        </p>
      )}
      {coincidencias.map((c) => (
        <p key={`${c.campo}-${c.texto}`} className="mt-2 rounded-foto bg-relleno px-3 py-2 text-nota [overflow-wrap:anywhere]">
          {c.campo}: <Resaltado texto={c.texto} terminos={resaltar} />
        </p>
      ))}

      <div className="mt-3 flex items-end justify-between gap-3 border-t border-linea pt-3">
        <div className="min-w-0 text-nota text-tinta-2">
          <p className="text-apoyo text-tinta">{MODALIDAD_LABEL[p.modalidad] ?? p.modalidad}</p>
          <p>{porCobrar ? 'Sin cobrar' : (PAGO_LABEL[p.metodo_pago ?? ''] ?? p.metodo_pago)}</p>
          {p.programado_para && (
            <p className="text-aviso" title="Pedido reservado por WhatsApp para esta hora">
              Reserva {horaReserva(p.programado_para)}
            </p>
          )}
        </div>
        <div className="shrink-0 text-right">
          <p className="text-titulo-hoja tabular-nums">{formatPrecio(p.total)}</p>
          {p.costo_domicilio > 0 && (
            <p className="text-nota text-tinta-2">con {formatPrecio(p.costo_domicilio)} de domicilio</p>
          )}
        </div>
      </div>

      <div className="mt-3 grid gap-2">
        {porCobrar && (
          <button type="button" onClick={acciones.onCobrar} className={BOTON_COBRAR}>
            Cobrar<span className="sr-only"> pedido #{corto}</span>
          </button>
        )}
        {siguiente && (
          <button
            type="button"
            disabled={cambiandoEstado}
            onClick={() => acciones.onSiguiente(siguiente.estado)}
            className={BOTON_AVANZAR}
          >
            {cambiandoEstado ? 'Guardando…' : siguiente.texto}
            <span className="sr-only"> #{corto}</span>
          </button>
        )}
        {p.tiene_comprobante && (
          <button type="button" onClick={acciones.onComprobante} disabled={abriendoComprobante} className={BOTON_SECUNDARIO}>
            Ver comprobante de pago<span className="sr-only"> del pedido #{corto}</span>
          </button>
        )}
        <div className="flex gap-2">
          <button type="button" onClick={acciones.onEditar} className={`${BOTON_SECUNDARIO} flex-1`}>
            Editar<span className="sr-only"> pedido #{corto}</span>
          </button>
          <button type="button" onClick={acciones.onDetalle} className={`${BOTON_SECUNDARIO} flex-1`}>
            Detalle<span className="sr-only"> del pedido #{corto}</span>
          </button>
        </div>
      </div>
    </article>
  );
}
