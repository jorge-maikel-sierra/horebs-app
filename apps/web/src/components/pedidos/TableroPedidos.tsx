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
import { BOTON_AVANZAR, BOTON_SECUNDARIO } from '@/components/formulario/estilos';
import { PAGO_LABEL, esPorCobrar, siguienteEstado, type AccionesTarjetaPedido } from './TarjetaPedido';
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
  if (esPorCobrar(p)) return { texto: 'Sin pagar', clase: 'bg-aviso-suave text-aviso' };
  if (p.estado === 'cancelado') return { texto: 'Cancelado', clase: 'bg-peligro-suave text-peligro' };
  if (p.pago_estado === 'pagado') return { texto: 'Pagado', clase: 'bg-exito-suave text-exito' };
  return { texto: PAGO_LABEL[p.metodo_pago] ?? p.metodo_pago, clase: 'bg-relleno text-tinta' };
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
      className={`rounded-tarjeta bg-superficie p-4 text-tinta ${movible ? 'cursor-grab active:cursor-grabbing' : ''} ${arrastrando ? 'opacity-40' : ''} ${cambiando ? 'animate-pulse' : ''}`}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="font-mono text-base font-bold">#{corto}</span>
        <div className="flex items-center gap-1">
          <span className="text-nota tabular-nums text-tinta-2">{tiempoTranscurrido(p.created_at, ahora)}</span>
          <MenuPedido etiqueta={`Más acciones del pedido #${corto}`} opciones={opcionesDe(p, esAdmin, acciones)} />
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5">
        <span className="text-apoyo font-semibold">{etiquetaEntrega(p)}</span>
        {esPorCobrar(p) ? (
          <button
            type="button"
            onClick={acciones.onCobrar}
            title="Cobrar este pedido"
            className={`presionable rounded-full px-2.5 py-0.5 text-nota font-semibold hover:brightness-95 ${pago.clase}`}
          >
            ● {pago.texto}
          </button>
        ) : (
          <span className={`rounded-full px-2.5 py-0.5 text-nota font-semibold ${pago.clase}`}>● {pago.texto}</span>
        )}
      </div>
      <p className="mt-1 truncate text-nota text-tinta-2">{nombreDelCliente(p.cliente)}</p>
      <ul className="mt-2 space-y-0.5 border-t border-relleno pt-2 text-apoyo">
        {p.items.slice(0, MAX_ITEMS).map((i, idx) => (
          <li key={i.variante_id ?? idx} className="truncate">
            <span className="font-bold tabular-nums">{i.cantidad} ×</span> {etiquetaItem(i)}
          </li>
        ))}
        {p.items.length > MAX_ITEMS && <li className="text-nota text-tinta-2">+{p.items.length - MAX_ITEMS} más</li>}
      </ul>
      <div className="mt-2 flex items-center justify-between text-apoyo">
        <span className="text-nota text-tinta-2">Total</span>
        <span className="font-bold tabular-nums">{formatPrecio(p.total)}</span>
      </div>
      <div className="mt-2 flex gap-2">
        <button
          type="button"
          onClick={acciones.onDetalle}
          className={`${BOTON_SECUNDARIO} flex-1`}
        >
          Ver pedido
        </button>
        {siguiente && (
          <button
            type="button"
            disabled={cambiando}
            onClick={() => acciones.onSiguiente(siguiente.estado)}
            className={`${BOTON_AVANZAR} flex-1`}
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
            className={`flex min-h-48 flex-col rounded-tarjeta p-3 transition-colors ${activa ? 'bg-acento-suave ring-2 ring-tinta' : 'bg-relleno'}`}
          >
            <header className="flex items-center justify-between px-1 pb-3">
              <h2 className="text-titular">{col.titulo}</h2>
              <span className="text-apoyo font-semibold text-tinta-2">{todos.length}</span>
            </header>
            <div className="flex flex-1 flex-col gap-3 xl:max-h-[calc(100vh-18rem)] xl:overflow-y-auto">
              {lista.length === 0 && (
                <p className="py-8 text-center text-apoyo text-tinta-2">Sin pedidos</p>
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
                  className={BOTON_SECUNDARIO}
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
