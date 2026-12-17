'use client';

import { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';
import { formatPrecio } from '@/lib/formato';
import { useAviso } from '@/lib/use-aviso';
import AvisoFlotante from '@/components/AvisoFlotante';
import { BOTON_AVANZAR, BOTON_SECUNDARIO, CAMPO, PAGINA } from '@/components/formulario/estilos';
import EncabezadoPagina from '@/components/panel/EncabezadoPagina';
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
      <label className="block text-nota">
        {actual ? `Lo lleva ${actual}` : 'Sin domiciliario'}
        <select
          aria-label="Elegir domiciliario"
          value={elegido}
          onChange={(e) => setElegido(e.target.value)}
          className={`mt-1.5 ${CAMPO}`}
        >
          <option value="">
            {opciones.length ? (actual ? 'Cambiar por…' : 'Elegir…') : 'No hay domiciliarios activos'}
          </option>
          {opciones.map((o) => (
            <option key={o.id} value={o.id}>{o.nombre ?? o.correo}</option>
          ))}
        </select>
      </label>
      {(elegido || actual) && (
        <div className="mt-2 flex gap-2">
          {elegido && (
            <button
              type="button"
              disabled={guardando}
              onClick={() => { onAsignar(elegido); setElegido(''); }}
              className={`${BOTON_SECUNDARIO} flex-1`}
            >
              Asignar
            </button>
          )}
          {actual && !elegido && (
            <button
              type="button"
              disabled={guardando}
              onClick={() => onAsignar(null)}
              className={`${BOTON_SECUNDARIO} flex-1`}
            >
              Quitar domiciliario
            </button>
          )}
        </div>
      )}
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
    <label className="mt-3 block text-nota">
      Zona
      <select
        value={actual ?? ''}
        disabled={guardando}
        onChange={(e) => onElegir(e.target.value || null)}
        className={`mt-1.5 ${CAMPO}`}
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
    <article className="flex min-w-0 flex-col rounded-tarjeta bg-superficie p-4">
      <div className="flex items-start justify-between gap-2">
        <h2 className="min-w-0 truncate text-titular">{nombreDelCliente(p.cliente)}</h2>
        <span
          className={`shrink-0 rounded-full px-2.5 py-0.5 text-nota ${enCamino ? 'bg-relleno' : 'bg-aviso-suave text-aviso'}`}
        >
          {enCamino ? 'En camino' : (COCINA[p.estado] ?? p.estado)}
        </span>
      </div>
      <p className="mt-0.5 text-nota text-tinta-2 tabular-nums">
        {formatFecha(p.created_at)} · #{p.id.slice(0, 8)}
      </p>
      <p className="mt-3 text-apoyo [overflow-wrap:anywhere]">
        {p.direccion_entrega ?? p.cliente.direccion ?? 'Sin dirección'}
      </p>
      {p.cliente.telefono && (
        <a
          href={`tel:${p.cliente.telefono}`}
          className="inline-flex min-h-11 items-center self-start text-apoyo text-acento-tinta tabular-nums"
        >
          Llamar al {p.cliente.telefono}
        </a>
      )}
      <p className="mt-1 flex items-baseline justify-between gap-3 border-t border-linea pt-3">
        <span className={`text-apoyo ${cobroPendiente(p) ? 'text-aviso' : 'text-exito'}`}>
          {cobroPendiente(p) ? 'Cobrar al entregar' : 'Pagado'}
        </span>
        <strong className="text-titulo-hoja tabular-nums">{formatPrecio(p.total)}</strong>
      </p>
      <ElegirZona actual={p.zona_id} zonas={zonas} guardando={guardando} onElegir={onZona} />
      <AsignarDomiciliario actual={p.domiciliario} opciones={opciones} guardando={guardando} onAsignar={onAsignar} />
      <div className="mt-3 flex flex-1 items-end">
        {(puedeSalir || enCamino) && (<button
          type="button"
          disabled={guardando}
          onClick={() => onEstado(enCamino ? 'entregado' : 'en_camino')}
          className={`${BOTON_AVANZAR} mt-auto w-full`}
        >
          {enCamino ? 'Marcar entregado' : 'Salió a domicilio'}
        </button>)}
      </div>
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
    <div className={PAGINA}>
      <EncabezadoPagina
        titulo="Domicilios"
        detalle={
          pedidos && pedidos.length > 0
            ? `${pedidos.length} ${pedidos.length === 1 ? 'pendiente' : 'pendientes'}`
            : undefined
        }
      />
      {error && (
        <p role="alert" className="mt-4 text-apoyo text-peligro">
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
