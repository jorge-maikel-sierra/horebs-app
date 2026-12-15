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
import PlegableAjustes from '@/components/domicilios/PlegableAjustes';
import SeccionZonas from '@/components/domicilios/SeccionZonas';
import SugerenciasAgrupar from '@/components/domicilios/SugerenciasAgrupar';
import type { SugerenciaDomicilio, ZonaDomicilio } from '@/components/domicilios/tipos';
import SeccionCorreosDomiciliarios, { type CorreoDomiciliario } from '@/components/configuracion/SeccionCorreosDomiciliarios';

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
  opciones,
  guardando,
  onAsignar,
}: {
  actual: string | null | undefined;
  opciones: CorreoDomiciliario[];
  guardando: boolean;
  onAsignar: (id: string | null) => void;
}) {
  const [elegidoManual, setElegidoManual] = useState('');
  // Precargado: el elegido a mano si sigue activo; si no, el primer domiciliario activo.
  const elegido = opciones.some((o) => o.id === elegidoManual) ? elegidoManual : (opciones[0]?.id ?? '');
  const setElegido = setElegidoManual;
  return (
    <div className="mt-3">
      <p className="text-xs font-semibold text-[color:var(--pos-secundario)]">
        Domiciliario: <span className="text-[color:var(--pos-texto)]">{actual ?? 'Sin asignar'}</span>
      </p>
      <div className="mt-1 flex gap-2">
        <select
          aria-label="Elegir domiciliario"
          value={elegido}
          onChange={(e) => setElegido(e.target.value)}
          className="h-10 min-w-0 flex-1 rounded-lg border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] px-3 text-sm text-[color:var(--pos-texto)]"
        >
          <option value="">{opciones.length ? 'Elegir…' : 'No hay domiciliarios activos'}</option>
          {opciones.map((o) => (
            <option key={o.id} value={o.id}>{o.nombre ?? o.correo}</option>
          ))}
        </select>
        <button
          type="button"
          disabled={guardando || !elegido}
          onClick={() => { onAsignar(elegido); setElegido(''); }}
          className="btn-press h-10 shrink-0 rounded-lg bg-[color:var(--pos-primario)] px-4 text-sm font-bold text-white disabled:opacity-50"
        >
          Asignar
        </button>
        {actual && (
          <button
            type="button"
            disabled={guardando}
            onClick={() => onAsignar(null)}
            className="btn-press h-10 shrink-0 rounded-lg border border-[color:var(--pos-borde)] px-3 text-sm font-semibold disabled:opacity-50"
          >
            Quitar
          </button>
        )}
      </div>
    </div>
  );
}

function ElegirZona({
  actual,
  zonas,
  guardando,
  onElegir,
}: {
  actual: string | null | undefined;
  zonas: ZonaDomicilio[];
  guardando: boolean;
  onElegir: (id: string | null) => void;
}) {
  if (zonas.length === 0) return null;
  return (
    <label className="mt-3 block text-xs font-semibold text-[color:var(--pos-secundario)]">
      Zona
      <select
        value={actual ?? ''}
        disabled={guardando}
        onChange={(e) => onElegir(e.target.value || null)}
        className="mt-1 h-10 w-full rounded-lg border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] px-3 text-sm font-normal text-[color:var(--pos-texto)]"
      >
        <option value="">Sin zona</option>
        {zonas.map((z) => (
          <option key={z.id} value={z.id}>{z.nombre}</option>
        ))}
      </select>
    </label>
  );
}

function TarjetaDomicilio({
  p,
  guardando,
  opciones,
  zonas,
  onEstado,
  onAsignar,
  onZona,
}: {
  p: PedidoAdmin;
  guardando: boolean;
  opciones: CorreoDomiciliario[];
  zonas: ZonaDomicilio[];
  onEstado: (estado: string) => void;
  onAsignar: (id: string | null) => void;
  onZona: (id: string | null) => void;
}) {
  const enCamino = p.estado === 'en_camino';
  const puedeSalir = p.estado === 'en_preparacion' || p.estado === 'confirmado';
  return (
    <article className="min-w-0 rounded-2xl border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] p-3 sm:p-4">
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
      <ElegirZona actual={p.zona_id} zonas={zonas} guardando={guardando} onElegir={onZona} />
      <AsignarDomiciliario actual={p.domiciliario} opciones={opciones} guardando={guardando} onAsignar={onAsignar} />
      {(puedeSalir || enCamino) && (
        <button
          type="button"
          disabled={guardando}
          onClick={() => onEstado(enCamino ? 'entregado' : 'en_camino')}
          className="btn-press mt-3 min-h-10 w-full rounded-lg bg-[color:var(--pos-primario)] text-sm font-bold text-white hover:bg-[color:var(--pos-primario-hover)] disabled:opacity-60"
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
  const [domiciliarios, setDomiciliarios] = useState<CorreoDomiciliario[]>([]);
  const [zonas, setZonas] = useState<ZonaDomicilio[]>([]);
  const [sugerencias, setSugerencias] = useState<SugerenciaDomicilio[]>([]);

  const cargarZonas = useCallback(async () => {
    try {
      const [rz, rs] = await Promise.all([
        adminFetch('/admin/zonas-domicilio'),
        adminFetch('/admin/zonas-domicilio/sugerencias'),
      ]);
      if (rz.ok) setZonas(await rz.json());
      if (rs.ok) setSugerencias(await rs.json());
    } catch {
      // Las zonas son una ayuda: si fallan, la pantalla sigue como siempre.
    }
  }, []);

  const cargar = useCallback(async () => {
    void cargarZonas();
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
  }, [cargarZonas]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void cargar();
    const t = setInterval(() => void cargar(), REFRESCO_MS);
    return () => clearInterval(t);
  }, [cargar]);

  async function cambiar(p: PedidoAdmin, cambios: object, ok: string, ruta = '', metodo = 'PATCH') {
    setGuardando(true);
    try {
      const res = await adminFetch(`/admin/pedidos/${p.id}${ruta}`, {
        method: metodo,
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

  async function aceptar(s: SugerenciaDomicilio) {
    setGuardando(true);
    try {
      for (const id of s.pedido_ids) {
        const res = await adminFetch(`/admin/pedidos/${id}/domiciliario`, {
          method: 'PUT',
          body: JSON.stringify({ domiciliario_id: s.domiciliario_id }),
        });
        if (!res.ok) throw new Error(await leerErrorApi(res, 'No se pudo asignar el domicilio.'));
      }
      mostrar(`${s.pedido_ids.length} domicilios asignados a ${s.domiciliario_nombre}`);
    } catch (err) {
      mostrar(err instanceof Error ? err.message : 'No se pudo asignar el domicilio.');
    } finally {
      await cargar();
      setGuardando(false);
    }
  }

  const codigos = new Map((pedidos ?? []).map((p) => [p.id, p.id.slice(0, 8)]));

  return (
    <div className="flex-1 bg-[color:var(--pos-fondo)] p-3 text-[color:var(--pos-texto)] sm:p-6 lg:p-8">
      <h1 className="text-xl font-bold sm:text-2xl">
        Domicilios
        {pedidos && pedidos.length > 0 && (
          <span className="ml-2 text-sm font-medium text-[color:var(--pos-secundario)]">
            {pedidos.length} {pedidos.length === 1 ? 'pendiente' : 'pendientes'}
          </span>
        )}
      </h1>
      <p className="mt-1 hidden text-sm text-[color:var(--pos-secundario)] sm:block">
        Seguimiento de entregas y recaudos
      </p>
      {error && (
        <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
      <SugerenciasAgrupar sugerencias={sugerencias} codigos={codigos} ocupado={guardando} onAceptar={aceptar} />
      {pedidos === null && !error && <CargandoSkeleton filas={3} />}
      {pedidos?.length === 0 && <EstadoVacio>No hay domicilios pendientes.</EstadoVacio>}
      <div className="mt-3 grid grid-cols-1 gap-3 sm:mt-4 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
        {pedidos?.map((p) => (
          <TarjetaDomicilio
            key={`${p.id}-${p.domiciliario ?? ''}`}
            p={p}
            guardando={guardando}
            onEstado={(estado) => cambiar(p, { estado }, estado === 'entregado' ? 'Domicilio entregado' : 'Domicilio en camino')}
            opciones={domiciliarios.filter((d) => d.activo)}
            zonas={zonas}
            onZona={(id) => cambiar(p, { zona_id: id }, id ? 'Zona guardada' : 'Zona quitada', '/zona', 'PUT')}
            onAsignar={(id) => cambiar(p, { domiciliario_id: id }, id ? 'Domiciliario asignado: le llegó el correo' : 'Domiciliario quitado', '/domiciliario', 'PUT')}
          />
        ))}
      </div>
      <div className="mt-4 max-w-2xl space-y-2 sm:mt-6 sm:space-y-3">
        <PlegableAjustes titulo="Zonas de domicilio" resumen={`${zonas.length}`}>
          <SeccionZonas embebida zonas={zonas} onCambio={() => void cargarZonas()} onAviso={mostrar} />
        </PlegableAjustes>
        <PlegableAjustes
          titulo="Domiciliarios y correos"
          resumen={`${domiciliarios.filter((d) => d.activo).length} de ${domiciliarios.length} activos`}
        >
          <SeccionCorreosDomiciliarios embebida onAviso={mostrar} onCambio={setDomiciliarios} />
        </PlegableAjustes>
      </div>
      <AvisoFlotante aviso={aviso} />
    </div>
  );
}
