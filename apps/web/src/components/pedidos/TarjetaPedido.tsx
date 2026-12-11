'use client';

import type { CSSProperties } from 'react';
import { formatPrecio } from '@/lib/formato';
import { CANAL_LABEL, MODALIDAD_LABEL } from '@/lib/pedidos-busqueda';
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
  pendiente: 'bg-[color:var(--pos-aviso-suave)] text-[color:var(--pos-aviso)]',
  confirmado: 'bg-[color:var(--pos-aviso-suave)] text-[color:var(--pos-aviso)]',
  en_preparacion: 'bg-[color:var(--pos-suave)] text-[color:var(--pos-primario)]',
  en_camino: 'bg-sky-500/10 text-sky-700 dark:text-sky-300',
  entregado: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  cancelado: 'bg-[color:var(--pos-error-suave)] text-[color:var(--pos-error)]',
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
const IconOjo = () => (<Icono><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></Icono>);
const IconCancelar = () => (<Icono><circle cx="12" cy="12" r="9" /><path d="m15 9-6 6M9 9l6 6" /></Icono>);

const BOTON_ICONO =
  'btn-press flex h-10 w-10 items-center justify-center rounded-lg border border-[color:var(--pos-borde)] text-[color:var(--pos-texto)] outline-none transition-colors hover:bg-[color:var(--pos-fondo)] focus-visible:ring-2 focus-visible:ring-[color:var(--pos-primario)] disabled:opacity-40';
const ETIQUETA = 'text-[10px] font-bold tracking-widest text-[color:var(--pos-secundario)] uppercase';
const CHIP = 'inline-block max-w-full truncate rounded-md bg-[color:var(--pos-fondo)] px-2 py-1 text-xs font-medium text-[color:var(--pos-texto)]';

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
    ...(siguiente ? [{ etiqueta: 'Cancelar pedido', icono: <IconCancelar />, peligro: true, onSelect: acciones.onCancelar }] : []),
    ...(esAdmin ? [{ etiqueta: 'Eliminar pedido', icono: <IconBasura />, peligro: true, onSelect: acciones.onEliminar }] : []),
  ];

  return (
    <article
      style={{ '--i': Math.min(indice, 8) } as CSSProperties}
      className={`resultado-item flex flex-col rounded-xl border bg-[color:var(--pos-superficie)] p-4 text-[color:var(--pos-texto)] shadow-sm ${porCobrar ? 'border-[color:var(--pos-acento)]' : 'border-[color:var(--pos-borde)]'}`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-1.5">
          <span className="rounded-md bg-[color:var(--pos-lateral)] px-2 py-0.5 text-[11px] font-bold text-white">{CANAL_LABEL[p.canal] ?? p.canal}</span>
          <span className={`flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-bold capitalize ${TONO_ESTADO[p.estado] ?? TONO_ESTADO.pendiente}`}>
            <span className="h-1.5 w-1.5 rounded-full bg-current" />
            {p.estado.replaceAll('_', ' ')}
          </span>
          {porCobrar && (
            <span className="rounded-md bg-[color:var(--pos-acento)] px-2 py-0.5 text-[11px] font-bold text-[color:var(--pos-lateral)]">Por cobrar</span>
          )}
          {p.stock_status === 'pendiente' && (
            <span title="El descuento automático de stock falló para este pedido — revisar el inventario a mano." className="rounded-md bg-[color:var(--pos-error)] px-2 py-0.5 text-[11px] font-bold text-white">⚠️ Stock</span>
          )}
        </div>
        <MenuPedido etiqueta={`Más acciones del pedido #${corto}`} opciones={opciones} />
      </div>

      <div className="mt-3 min-w-0">
        <h2 className="truncate text-lg leading-tight font-bold">
          <Resaltado texto={nombreDelCliente(p.cliente)} terminos={resaltar} />
        </h2>
        <p className="mt-0.5 truncate text-xs text-[color:var(--pos-secundario)]">
          {p.cliente.telefono ? <Resaltado texto={p.cliente.telefono} terminos={resaltar} /> : 'Sin teléfono'} · {formatFecha(p.created_at)} · código{' '}
          <span className="font-mono">#<Resaltado texto={corto} terminos={resaltar} /></span>
        </p>
      </div>

      <ul className="mt-3 flex-1 space-y-0.5 text-[13px] text-[color:var(--pos-secundario)]">
        {p.items.slice(0, 4).map((i, idx) => (
          <li key={i.variante_id ?? idx} className="truncate">
            <span className="font-bold tabular-nums text-[color:var(--pos-texto)]">{i.cantidad}×</span>{' '}
            <Resaltado texto={etiquetaItem(i)} terminos={resaltar} />
          </li>
        ))}
        {p.items.length > 4 && <li>+{p.items.length - 4} más</li>}
      </ul>

      {p.notas && (
        <p className="mt-2 rounded-lg bg-[color:var(--pos-suave)] px-2 py-1 text-[11px] whitespace-pre-line [overflow-wrap:anywhere]">
          <span className="font-bold">Nota:</span> {p.notas}
        </p>
      )}
      {coincidencias.map((c) => (
        <p key={`${c.campo}-${c.texto}`} className="mt-2 flex items-start gap-1 rounded-lg bg-[color:var(--pos-suave)] px-2 py-1 text-[11px]">
          <span className="shrink-0 font-bold">{c.campo}:</span>
          <span className="min-w-0 [overflow-wrap:anywhere]"><Resaltado texto={c.texto} terminos={resaltar} /></span>
        </p>
      ))}

      <div className="mt-3 grid grid-cols-2 gap-3">
        <div className="min-w-0 space-y-1">
          <p className={ETIQUETA}>Entrega</p>
          <span className={CHIP}>{MODALIDAD_LABEL[p.modalidad] ?? p.modalidad}</span>
          {p.programado_para && (
            <span className="ml-1 inline-block rounded-md bg-sky-500/10 px-2 py-1 text-xs font-semibold text-sky-700 dark:text-sky-300" title="Pedido reservado por WhatsApp para esta hora">🕒 Reserva {horaReserva(p.programado_para)}</span>
          )}
        </div>
        <div className="min-w-0 space-y-1">
          <p className={ETIQUETA}>Pago</p>
          <span className={`${CHIP} ${porCobrar ? '' : 'capitalize'}`}>{porCobrar ? 'Sin cobrar' : p.metodo_pago}</span>
          {p.tiene_comprobante && (
            <button type="button" onClick={acciones.onComprobante} disabled={abriendoComprobante} className="btn-press ml-1 inline-block rounded-md bg-emerald-500/10 px-2 py-1 text-xs font-semibold text-emerald-700 outline-none hover:bg-emerald-500/20 focus-visible:ring-2 focus-visible:ring-emerald-600/60 disabled:opacity-60 dark:text-emerald-300">
              💸 Comprobante<span className="sr-only"> del pedido #{corto}</span>
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p className="text-2xl font-bold tracking-tight tabular-nums">{formatPrecio(p.total)}</p>
          {p.costo_domicilio > 0 && <p className="text-[11px] text-[color:var(--pos-secundario)]">incl. {formatPrecio(p.costo_domicilio)} domicilio</p>}
        </div>
        <div className="flex shrink-0 gap-2">
          <button type="button" onClick={acciones.onDetalle} title="Ver detalle" className={BOTON_ICONO}>
            <IconOjo /><span className="sr-only">Ver detalle del pedido #{corto}</span>
          </button>
          <button type="button" disabled={descargando} onClick={acciones.onDescargar} title="Descargar comprobante" className={BOTON_ICONO}>
            <IconDescargar /><span className="sr-only">Descargar comprobante del pedido #{corto}</span>
          </button>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-2">
        {porCobrar && (
          <button type="button" onClick={acciones.onCobrar} className="btn-press min-h-11 w-full rounded-lg bg-[color:var(--pos-acento)] text-sm font-bold text-[color:var(--pos-lateral)] outline-none hover:brightness-95 focus-visible:ring-2 focus-visible:ring-[color:var(--pos-primario)]">
            Cobrar {formatPrecio(p.total)}<span className="sr-only"> pedido #{corto}</span>
          </button>
        )}
        {siguiente && (
          <button type="button" disabled={cambiandoEstado} onClick={() => acciones.onSiguiente(siguiente.estado)} className="btn-press min-h-11 w-full rounded-lg bg-[color:var(--pos-primario)] text-sm font-bold text-white outline-none hover:bg-[color:var(--pos-primario-hover)] focus-visible:ring-2 focus-visible:ring-[color:var(--pos-primario)] focus-visible:ring-offset-2 disabled:bg-[color:var(--pos-desactivado)]">
            {cambiandoEstado ? 'Guardando…' : siguiente.texto}<span className="sr-only"> #{corto}</span>
          </button>
        )}
        <button type="button" onClick={acciones.onEditar} className="btn-press min-h-11 w-full rounded-lg border border-[color:var(--pos-borde)] text-sm font-semibold outline-none hover:bg-[color:var(--pos-fondo)] focus-visible:ring-2 focus-visible:ring-[color:var(--pos-primario)]">
          Editar pedido<span className="sr-only"> #{corto}</span>
        </button>
      </div>
    </article>
  );
}
