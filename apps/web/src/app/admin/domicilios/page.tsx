'use client';

import { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';
import { formatPrecio } from '@/lib/formato';
import { useAviso } from '@/lib/use-aviso';
import AvisoFlotante from '@/components/AvisoFlotante';
import CargandoSkeleton from '@/components/CargandoSkeleton';
import EstadoVacio from '@/components/EstadoVacio';
import { nombreDelCliente, type PedidoAdmin } from '@/components/pedidos/tipos';
import { formatFecha } from '@/components/pedidos/TarjetaPedido';

const REFRESCO_MS = 20_000;
const COCINA: Record<string, string> = {
  pendiente: 'Por confirmar',
  confirmado: 'En cola',
  en_preparacion: 'En el horno',
  en_camino: 'Listo',
  entregado: 'Entregado',
};

function cobroPendiente(p: PedidoAdmin): boolean {
  return p.pago_estado === 'pendiente' || (p.metodo_pago === 'efectivo' && p.estado !== 'entregado');
}

function AsignarDomiciliario({
  actual,
  guardando,
  onAsignar,
}: {
  actual: string | null | undefined;
  guardando: boolean;
  onAsignar: (nombre: string) => void;
}) {
  const [nombre, setNombre] = useState(actual ?? '');
  const cambio = nombre.trim() !== (actual ?? '');
  return (
    <div className="mt-3">
      <label className="text-xs font-semibold text-[color:var(--pos-secundario)]">
        Domiciliario
        <div className="mt-1 flex gap-2">
          <input
            value={nombre}
            maxLength={80}
            placeholder="Nombre del responsable"
            onChange={(e) => setNombre(e.target.value)}
            className="h-11 min-w-0 flex-1 rounded-lg border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] px-3 text-sm font-normal text-[color:var(--pos-texto)]"
          />
          {cambio && (
            <button
              type="button"
              disabled={guardando}
              onClick={() => onAsignar(nombre)}
              className="btn-press h-11 shrink-0 rounded-lg border border-[color:var(--pos-borde)] px-3 text-sm font-bold disabled:opacity-60"
            >
              {nombre.trim() ? 'Asignar' : 'Quitar'}
            </button>
          )}
        </div>
      </label>
    </div>
  );
}

function TarjetaDomicilio({
  p,
  guardando,
  onEstado,
  onAsignar,
}: {
  p: PedidoAdmin;
  guardando: boolean;
  onEstado: (estado: string) => void;
  onAsignar: (nombre: string) => void;
}) {
  const enCamino = p.estado === 'en_camino';
  const puedeSalir = p.estado === 'en_preparacion' || p.estado === 'confirmado';
  return (
    <article className="min-w-0 rounded-2xl border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-mono font-bold">#{p.id.slice(0, 8)}</h2>
        <span className="rounded-full bg-[color:var(--pos-aviso-suave)] px-2.5 py-1 text-xs font-bold text-[color:var(--pos-aviso)]">
          {enCamino ? 'En camino' : 'Pendiente'}
        </span>
      </div>
      <p className="mt-2 truncate font-semibold">{nombreDelCliente(p.cliente)}</p>
      <p className="break-words text-sm text-[color:var(--pos-secundario)]">
        {p.direccion_entrega ?? p.cliente.direccion ?? 'Sin dirección'}
        {p.cliente.telefono ? ` · ${p.cliente.telefono}` : ''}
      </p>
      <p className="mt-1 text-xs text-[color:var(--pos-secundario)]">
        {formatFecha(p.created_at)} · Cocina: {COCINA[p.estado] ?? p.estado}
      </p>
      <div className="mt-3 flex items-center justify-between rounded-lg bg-[color:var(--pos-fondo)] px-3 py-2 text-sm">
        <span>{cobroPendiente(p) ? 'Recaudo pendiente' : 'Pagado'}</span>
        <strong className="tabular-nums">{formatPrecio(p.total)}</strong>
      </div>
      <AsignarDomiciliario actual={p.domiciliario} guardando={guardando} onAsignar={onAsignar} />
      {(puedeSalir || enCamino) && (
        <button
          type="button"
          disabled={guardando}
          onClick={() => onEstado(enCamino ? 'entregado' : 'en_camino')}
          className="btn-press mt-3 min-h-11 w-full rounded-lg bg-[color:var(--pos-primario)] text-sm font-bold text-white hover:bg-[color:var(--pos-primario-hover)] disabled:opacity-60"
        >
          {enCamino ? 'Marcar entregado' : 'Salió a domicilio'}
        </button>
      )}
    </article>
  );
}

export default function DomiciliosPage() {
  const { aviso, mostrar } = useAviso();
  const [pedidos, setPedidos] = useState<PedidoAdmin[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const res = await adminFetch('/admin/pedidos');
      if (!res.ok) throw new Error(await leerErrorApi(res, 'No se pudieron cargar los domicilios.'));
      const todos: PedidoAdmin[] = await res.json();
      setPedidos(
        todos.filter(
          (p) => p.modalidad === 'domicilio' && p.estado !== 'entregado' && p.estado !== 'cancelado',
        ),
      );
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido.');
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void cargar();
    const t = setInterval(() => void cargar(), REFRESCO_MS);
    return () => clearInterval(t);
  }, [cargar]);

  async function cambiar(p: PedidoAdmin, cambios: object, ok: string) {
    setGuardando(true);
    try {
      const res = await adminFetch(`/admin/pedidos/${p.id}`, {
        method: 'PATCH',
        body: JSON.stringify(cambios),
      });
      if (!res.ok) throw new Error(await leerErrorApi(res, 'No se pudo actualizar el domicilio.'));
      await cargar();
      mostrar(ok);
    } catch (err) {
      mostrar(err instanceof Error ? err.message : 'No se pudo actualizar el domicilio.');
    } finally {
      setGuardando(false);
    }
  }

  return (
    <div className="flex-1 bg-[color:var(--pos-fondo)] p-4 text-[color:var(--pos-texto)] sm:p-6 lg:p-8">
      <h1 className="text-2xl font-bold">Domicilios</h1>
      <p className="mt-1 text-sm text-[color:var(--pos-secundario)]">
        Seguimiento de entregas y recaudos
      </p>
      {error && (
        <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
      {pedidos === null && !error && <CargandoSkeleton filas={3} />}
      {pedidos?.length === 0 && <EstadoVacio>No hay domicilios pendientes.</EstadoVacio>}
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {pedidos?.map((p) => (
          <TarjetaDomicilio
            key={`${p.id}-${p.domiciliario ?? ''}`}
            p={p}
            guardando={guardando}
            onEstado={(estado) => cambiar(p, { estado }, estado === 'entregado' ? 'Domicilio entregado' : 'Domicilio en camino')}
            onAsignar={(nombre) => cambiar(p, { domiciliario: nombre }, nombre.trim() ? 'Domiciliario asignado' : 'Domiciliario quitado')}
          />
        ))}
      </div>
      <AvisoFlotante aviso={aviso} />
    </div>
  );
}
