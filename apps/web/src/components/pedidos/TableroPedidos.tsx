'use client';

import { useEffect, useState } from 'react';
import { formatPrecio } from '@/lib/formato';
import { MODALIDAD_LABEL } from '@/lib/pedidos-busqueda';
import {
  COLUMNAS_TABLERO,
  columnaDe,
  destinoArrastre,
  tiempoTranscurrido,
  type ColumnaTablero,
} from '@/lib/pedidos-tablero';
import MenuPedido, { type OpcionMenu } from './MenuPedido';
import { esPorCobrar, siguienteEstado, type AccionesTarjetaPedido } from './TarjetaPedido';
import { etiquetaItem, nombreDelCliente, type PedidoAdmin } from './tipos';

const MAX_ITEMS = 3;
const MAX_CERRADOS = 20;
const UN_MINUTO = 60_000;

const PUNTO = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <circle cx="12" cy="12" r="3" />
  </svg>
);

function etiquetaEntrega(p: PedidoAdmin) {
  if (p.modalidad === 'retiro') return 'Recoger';
  if (p.modalidad === 'local') return p.mesa ? `Mesa · ${p.mesa}` : 'En el local';
  return MODALIDAD_LABEL[p.modalidad] ?? p.modalidad;
}

function chipPago(p: PedidoAdmin) {
  if (esPorCobrar(p)) return { texto: 'Sin pagar', clase: 'bg-[color:var(--pos-aviso-suave)] text-[color:var(--pos-aviso)]' };
  if (p.estado === 'cancelado') return { texto: 'Cancelado', clase: 'bg-[color:var(--pos-error-suave)] text-[color:var(--pos-error)]' };
  if (p.pago_estado === 'pagado') return { texto: 'Pagado', clase: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' };
  return { texto: p.metodo_pago, clase: 'bg-[color:var(--pos-fondo)] text-[color:var(--pos-texto)] capitalize' };
}

function opcionesDe(p: PedidoAdmin, esAdmin: boolean, a: AccionesTarjetaPedido): OpcionMenu[] {
  const cancelable = !['cancelado', 'entregado'].includes(p.estado);
  return [
    { etiqueta: 'Editar pedido', icono: PUNTO, onSelect: a.onEditar },
    {
      etiqueta: 'Editar cliente',
      icono: PUNTO,
      deshabilitada: !p.cliente.id,
      titulo: !p.cliente.id ? 'El cliente de este pedido fue eliminado' : undefined,
      onSelect: a.onEditarCliente,
    },
    { etiqueta: 'Descargar comprobante', icono: PUNTO, onSelect: a.onDescargar },
    ...(p.tiene_comprobante ? [{ etiqueta: 'Ver comprobante de pago', icono: PUNTO, onSelect: a.onComprobante }] : []),
    ...(cancelable ? [{ etiqueta: 'Cancelar pedido', icono: PUNTO, peligro: true, onSelect: a.onCancelar }] : []),
    ...(esAdmin ? [{ etiqueta: 'Eliminar pedido', icono: PUNTO, peligro: true, onSelect: a.onEliminar }] : []),
  ];
}

function TarjetaTablero({
  pedido: p,
  ahora,
  esAdmin,
  cambiando,
  arrastrando,
  acciones,
  onArrastre,
}: {
  pedido: PedidoAdmin;
  ahora: number;
  esAdmin: boolean;
  cambiando: boolean;
  arrastrando: boolean;
  acciones: AccionesTarjetaPedido;
  onArrastre: (id: string | null) => void;
}) {
  const siguiente = siguienteEstado(p);
  const pago = chipPago(p);
  const corto = p.id.slice(0, 8);
  const movible = p.estado !== 'cancelado' && p.estado !== 'entregado';
  return (
    <article
      draggable={movible && !cambiando}
      onDragStart={(e) => {
        e.dataTransfer.setData('text/plain', p.id);
        e.dataTransfer.effectAllowed = 'move';
        onArrastre(p.id);
      }}
      onDragEnd={() => onArrastre(null)}
      data-pedido-id={p.id}
      className={`rounded-xl border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] p-3 text-[color:var(--pos-texto)] shadow-sm ${movible ? 'cursor-grab active:cursor-grabbing' : ''} ${arrastrando ? 'opacity-40' : ''} ${cambiando ? 'animate-pulse' : ''}`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="font-mono text-base font-bold">#{corto}</span>
        <div className="flex items-center gap-1">
          <span className="text-xs tabular-nums text-[color:var(--pos-secundario)]">{tiempoTranscurrido(p.created_at, ahora)}</span>
          <MenuPedido etiqueta={`Más acciones del pedido #${corto}`} opciones={opcionesDe(p, esAdmin, acciones)} />
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
        <span className="text-sm font-bold">{etiquetaEntrega(p)}</span>
        {esPorCobrar(p) ? (
          <button
            type="button"
            onClick={acciones.onCobrar}
            title="Cobrar este pedido"
            className={`rounded-full px-2.5 py-1 text-xs font-bold hover:brightness-95 ${pago.clase}`}
          >
            ● {pago.texto}
          </button>
        ) : (
          <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${pago.clase}`}>● {pago.texto}</span>
        )}
      </div>
      <p className="mt-1 truncate text-xs text-[color:var(--pos-secundario)]">{nombreDelCliente(p.cliente)}</p>
      <ul className="mt-2 space-y-0.5 border-t border-[color:var(--pos-borde)] pt-2 text-[13px]">
        {p.items.slice(0, MAX_ITEMS).map((i, idx) => (
          <li key={i.variante_id ?? idx} className="truncate">
            <span className="font-bold tabular-nums">{i.cantidad} ×</span> {etiquetaItem(i)}
          </li>
        ))}
        {p.items.length > MAX_ITEMS && <li className="text-xs text-[color:var(--pos-secundario)]">+{p.items.length - MAX_ITEMS} más</li>}
      </ul>
      <div className="mt-2 flex items-center justify-between text-sm">
        <span className="text-xs text-[color:var(--pos-secundario)]">Total</span>
        <span className="font-bold tabular-nums">{formatPrecio(p.total)}</span>
      </div>
      <div className="mt-2 flex gap-2">
        <button
          type="button"
          onClick={acciones.onDetalle}
          className="btn-press min-h-10 flex-1 rounded-lg border border-[color:var(--pos-borde)] text-sm font-semibold hover:bg-[color:var(--pos-fondo)]"
        >
          Ver pedido
        </button>
        {siguiente && (
          <button
            type="button"
            disabled={cambiando}
            onClick={() => acciones.onSiguiente(siguiente.estado)}
            className="btn-press min-h-10 flex-1 rounded-lg border border-[color:var(--pos-primario)] text-sm font-semibold text-[color:var(--pos-primario)] hover:bg-[color:var(--pos-suave)] disabled:opacity-50"
          >
            {cambiando ? 'Guardando…' : textoCorto(p)}
          </button>
        )}
      </div>
    </article>
  );
}

function textoCorto(p: PedidoAdmin): string {
  switch (p.estado) {
    case 'pendiente':
      return 'Confirmar';
    case 'confirmado':
      return 'Preparar';
    case 'en_preparacion':
      return p.modalidad === 'domicilio' ? 'Listo' : 'Entregado';
    default:
      return 'Entregado';
  }
}

export default function TableroPedidos({
  pedidos,
  esAdmin,
  cambiandoId,
  accionesDe,
  onMover,
  onAviso,
}: {
  pedidos: PedidoAdmin[];
  esAdmin: boolean;
  cambiandoId: string | null;
  accionesDe: (p: PedidoAdmin) => AccionesTarjetaPedido;
  onMover: (p: PedidoAdmin, estado: string) => void;
  onAviso: (mensaje: string) => void;
}) {
  const [ahora, setAhora] = useState(() => Date.now());
  const [arrastradoId, setArrastradoId] = useState<string | null>(null);
  const [encima, setEncima] = useState<ColumnaTablero | null>(null);
  const [verTodosCerrados, setVerTodosCerrados] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), UN_MINUTO);
    return () => clearInterval(t);
  }, []);

  function soltar(destino: ColumnaTablero, id: string) {
    setEncima(null);
    setArrastradoId(null);
    const p = pedidos.find((x) => x.id === id);
    if (!p) return;
    const r = destinoArrastre(p, destino);
    if (r.ok) onMover(p, r.estado);
    else if (r.motivo) onAviso(r.motivo);
  }

  return (
    <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4" data-testid="tablero-pedidos">
      {COLUMNAS_TABLERO.map((col) => {
        const todos = pedidos
          .filter((p) => columnaDe(p) === col.id)
          .sort((a, b) => (col.id === 'cerrados' ? b.created_at.localeCompare(a.created_at) : a.created_at.localeCompare(b.created_at)));
        const recortar = col.id === 'cerrados' && !verTodosCerrados && todos.length > MAX_CERRADOS;
        const lista = recortar ? todos.slice(0, MAX_CERRADOS) : todos;
        const activa = encima === col.id;
        return (
          <section
            key={col.id}
            aria-label={col.titulo}
            data-columna={col.id}
            onDragOver={(e) => {
              if (!arrastradoId) return;
              e.preventDefault();
              setEncima(col.id);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node)) setEncima(null);
            }}
            onDrop={(e) => {
              e.preventDefault();
              soltar(col.id, e.dataTransfer.getData('text/plain') || arrastradoId || '');
            }}
            className={`flex min-h-48 flex-col rounded-2xl p-3 transition-colors ${activa ? 'bg-[color:var(--pos-suave)] ring-2 ring-[color:var(--pos-primario)]' : 'bg-[color:var(--pos-skeleton)]'}`}
          >
            <header className="flex items-center justify-between px-1 pb-3">
              <h2 className="text-base font-bold">{col.titulo}</h2>
              <span className="text-sm font-bold text-[color:var(--pos-secundario)]">{todos.length}</span>
            </header>
            <div className="flex flex-1 flex-col gap-3 xl:max-h-[calc(100vh-18rem)] xl:overflow-y-auto">
              {lista.length === 0 && (
                <p className="py-8 text-center text-sm text-[color:var(--pos-secundario)]">Sin pedidos</p>
              )}
              {lista.map((p) => (
                <TarjetaTablero
                  key={p.id}
                  pedido={p}
                  ahora={ahora}
                  esAdmin={esAdmin}
                  cambiando={cambiandoId === p.id}
                  arrastrando={arrastradoId === p.id}
                  acciones={accionesDe(p)}
                  onArrastre={setArrastradoId}
                />
              ))}
              {recortar && (
                <button
                  type="button"
                  onClick={() => setVerTodosCerrados(true)}
                  className="min-h-10 rounded-lg text-sm font-semibold text-[color:var(--pos-primario)] hover:underline"
                >
                  Ver los {todos.length - MAX_CERRADOS} anteriores
                </button>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}
