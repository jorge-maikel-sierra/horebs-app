'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { adminFetch } from '@/lib/admin-fetch';
import { formatPrecio } from '@/lib/formato';
import { useRol } from '@/lib/use-rol';
import { useAviso } from '@/lib/use-aviso';
import AvisoFlotante from '@/components/AvisoFlotante';
import CargandoSkeleton from '@/components/CargandoSkeleton';
import ModalBase from '@/components/ModalBase';
import ModalConfirmar from '@/components/ModalConfirmar';
import BuscadorPedidos from '@/components/pedidos/BuscadorPedidos';
import ModalEditarCliente from '@/components/pedidos/ModalEditarCliente';
import ModalCobrarPedido from '@/components/pedidos/ModalCobrarPedido';
import TarjetaPedido, { esPorCobrar, formatFecha, type AccionesTarjetaPedido } from '@/components/pedidos/TarjetaPedido';
import TableroPedidos from '@/components/pedidos/TableroPedidos';
import ModalEditarPedido from '@/components/pedidos/ModalEditarPedido';
import PausaCombo from '@/components/pedidos/PausaCombo';
import {
  etiquetaItem,
  nombreDelCliente,
  type Categoria,
  type ClientePedido,
  type PedidoAdmin,
  type Producto,
} from '@/components/pedidos/tipos';
import { useDebounced } from '@/lib/use-debounced';
import { hoyBogota } from '@/lib/semana';
import {
  FILTROS_INICIALES,
  buscarPedidos,
  coincidenciasOcultas,
  terminosParaResaltar,
  type FiltrosPedidos,
} from '@/lib/pedidos-busqueda';
import { leerErrorApi } from '@/lib/error-api';

function PedidosInterno() {
  const { rol } = useRol();
  const { aviso, mostrar } = useAviso();
  const [pedidos, setPedidos] = useState<PedidoAdmin[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filtros, setFiltros] = useState<FiltrosPedidos>(FILTROS_INICIALES);
  const [hoy] = useState(hoyBogota);

  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [productosCatalogo, setProductosCatalogo] = useState<Producto[]>([]);

  const [clienteEnEdicion, setClienteEnEdicion] =
    useState<ClientePedido | null>(null);
  const [pedidoEnEdicion, setPedidoEnEdicion] = useState<PedidoAdmin | null>(
    null,
  );
  const [detalleId, setDetalleId] = useState<string | null>(null);
  const [pedidoAEliminar, setPedidoAEliminar] = useState<PedidoAdmin | null>(
    null,
  );
  const [eliminando, setEliminando] = useState(false);
  const [descargandoId, setDescargandoId] = useState<string | null>(null);
  const [abriendoComprobanteId, setAbriendoComprobanteId] = useState<
    string | null
  >(null);
  const [cambiandoEstadoId, setCambiandoEstadoId] = useState<string | null>(
    null,
  );
  const [pedidoACancelar, setPedidoACancelar] = useState<PedidoAdmin | null>(
    null,
  );
  const [pedidoACobrar, setPedidoACobrar] = useState<PedidoAdmin | null>(null);
  const [cobrando, setCobrando] = useState(false);
  const [errorCobro, setErrorCobro] = useState<string | null>(null);
  const [soloPorCobrar, setSoloPorCobrar] = useState(false);
  const [vista, setVista] = useState<'tablero' | 'lista'>('tablero');

  useEffect(() => {
    adminFetch('/admin/pedidos')
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(
            await leerErrorApi(res, 'No se pudieron cargar los pedidos.'),
          );
        }
        setPedidos(await res.json());
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Error desconocido.'),
      )
      .finally(() => setCargando(false));

    const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';
    Promise.all([
      fetch(`${apiUrl}/catalogo/categorias`).then((r) => r.json()),
      fetch(`${apiUrl}/catalogo/productos`).then((r) => r.json()),
    ])
      .then(([cats, prods]) => {
        setCategorias(cats);
        setProductosCatalogo(prods);
      })
      .catch(() => undefined);
  }, []);

  function clienteGuardado(actualizado: ClientePedido) {
    // El cliente es un registro compartido: se refleja en todos sus pedidos de la lista.
    setPedidos((prev) =>
      prev.map((p) =>
        p.cliente.id === actualizado.id
          ? { ...p, cliente: { ...p.cliente, ...actualizado } }
          : p,
      ),
    );
    setClienteEnEdicion(null);
    mostrar('Cliente actualizado');
  }

  function pedidoGuardado(actualizado: PedidoAdmin) {
    setPedidos((prev) =>
      prev.map((p) => (p.id === actualizado.id ? actualizado : p)),
    );
    setPedidoEnEdicion(null);
    mostrar('Pedido actualizado');
  }

  async function confirmarEliminarPedido() {
    const p = pedidoAEliminar;
    if (!p) return;
    setEliminando(true);
    try {
      const res = await adminFetch(`/admin/pedidos/${p.id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        throw new Error(
          await leerErrorApi(res, 'No se pudo eliminar el pedido.'),
        );
      }
      setPedidos((prev) => prev.filter((x) => x.id !== p.id));
      mostrar('Pedido eliminado');
    } catch (err) {
      mostrar(
        err instanceof Error ? err.message : 'No se pudo eliminar el pedido.',
        true,
      );
    } finally {
      setEliminando(false);
      setPedidoAEliminar(null);
    }
  }

  async function cobrarPedido(metodo: string) {
    const p = pedidoACobrar;
    if (!p) return;
    setCobrando(true);
    setErrorCobro(null);
    try {
      const res = await adminFetch(`/admin/pedidos/${p.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ metodo_pago: metodo, cobrado: true }),
      });
      if (!res.ok) throw new Error(await leerErrorApi(res, 'No se pudo registrar el cobro.'));
      const actualizado: PedidoAdmin = await res.json();
      setPedidos((prev) => prev.map((x) => (x.id === actualizado.id ? actualizado : x)));
      setPedidoACobrar(null);
      mostrar('Cobro registrado: ya cuenta en la caja');
    } catch (err) {
      setErrorCobro(err instanceof Error ? err.message : 'No se pudo registrar el cobro.');
    } finally {
      setCobrando(false);
    }
  }

  async function cambiarEstado(p: PedidoAdmin, estado: string) {
    setCambiandoEstadoId(p.id);
    try {
      const res = await adminFetch(`/admin/pedidos/${p.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ estado }),
      });
      if (!res.ok) {
        throw new Error(
          await leerErrorApi(res, 'No se pudo cambiar el estado.'),
        );
      }
      const actualizado: PedidoAdmin = await res.json();
      setPedidos((prev) =>
        prev.map((x) => (x.id === actualizado.id ? actualizado : x)),
      );
      mostrar(
        p.canal === 'whatsapp'
          ? 'Estado actualizado — se le avisó al cliente por WhatsApp'
          : 'Estado actualizado',
      );
    } catch (err) {
      mostrar(
        err instanceof Error ? err.message : 'No se pudo cambiar el estado.',
        true,
      );
    } finally {
      setCambiandoEstadoId(null);
      setPedidoACancelar(null);
    }
  }

  async function verComprobante(p: PedidoAdmin) {
    setAbriendoComprobanteId(p.id);
    // La pestaña se abre antes del await: si no, el navegador la bloquea
    // como popup por no venir directo del clic.
    const ventana = window.open('', '_blank');
    try {
      const res = await adminFetch(`/admin/pedidos/${p.id}/comprobante`);
      if (!res.ok) {
        throw new Error(
          await leerErrorApi(res, 'No se pudo abrir el comprobante.'),
        );
      }
      const { url } = (await res.json()) as { url: string };
      // Si el navegador bloqueó la pestaña, se abre en la misma.
      if (ventana) ventana.location.href = url;
      else window.location.assign(url);
    } catch (err) {
      ventana?.close();
      mostrar(
        err instanceof Error ? err.message : 'No se pudo abrir el comprobante.',
        true,
      );
    } finally {
      setAbriendoComprobanteId(null);
    }
  }

  async function descargarFactura(p: PedidoAdmin) {
    setDescargandoId(p.id);
    try {
      const res = await adminFetch(`/admin/pedidos/${p.id}/factura`);
      if (!res.ok) {
        throw new Error(
          await leerErrorApi(res, 'No se pudo generar el comprobante.'),
        );
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `comprobante-${p.id.slice(0, 8)}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      mostrar(
        err instanceof Error
          ? err.message
          : 'No se pudo descargar el comprobante.',
        true,
      );
    } finally {
      setDescargandoId(null);
    }
  }

  const pedidoDetalle = pedidos.find((p) => p.id === detalleId) ?? null;

  // El texto se aplica con un pequeño debounce: la lista no se recalcula ni se
  // vuelve a animar en cada tecla.
  const aplicados = useDebounced(filtros, 180);
  const { resultados: pedidosFiltrados, terminos } = useMemo(
    () => buscarPedidos(pedidos, aplicados, hoy),
    [pedidos, aplicados, hoy],
  );
  const resaltar = terminosParaResaltar(terminos);
  const porCobrar = useMemo(() => pedidos.filter(esPorCobrar), [pedidos]);
  const visibles = soloPorCobrar ? pedidosFiltrados.filter(esPorCobrar) : pedidosFiltrados;
  const firmaBusqueda = JSON.stringify(aplicados);

  const accionesDe = (p: PedidoAdmin): AccionesTarjetaPedido => ({
    onDetalle: () => setDetalleId(p.id),
    onDescargar: () => descargarFactura(p),
    onComprobante: () => verComprobante(p),
    onSiguiente: (estado) => cambiarEstado(p, estado),
    onEditar: () => setPedidoEnEdicion(p),
    onEditarCliente: () => setClienteEnEdicion(p.cliente),
    onCancelar: () => setPedidoACancelar(p),
    onEliminar: () => setPedidoAEliminar(p),
    onCobrar: () => { setErrorCobro(null); setPedidoACobrar(p); },
  });

  return (
    <div className="flex-1 bg-[color:var(--pos-fondo)] p-4 text-[color:var(--pos-texto)] sm:p-6 lg:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">
          Pedidos
        </h1>
        <div className="flex flex-wrap items-center gap-3">
          <PausaCombo />
          <Link
            href="/admin/pos"
            className="min-h-10 rounded-lg bg-[color:var(--pos-primario)] px-4 py-2 text-sm font-bold text-white hover:bg-[color:var(--pos-primario-hover)]"
          >
            Volver al POS
          </Link>
        </div>
      </div>
      <p className="mt-1 text-sm text-[color:var(--pos-secundario)]">
        Últimos {pedidos.length} pedidos, web y del local.
      </p>
      <div className="mt-3 inline-flex rounded-lg border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] p-1" role="group" aria-label="Vista de pedidos">
        {(['tablero', 'lista'] as const).map((v) => (
          <button
            key={v}
            type="button"
            aria-pressed={vista === v}
            onClick={() => setVista(v)}
            className={`min-h-9 rounded-md px-4 text-sm font-bold ${vista === v ? 'bg-[color:var(--pos-lateral)] text-white' : 'text-[color:var(--pos-secundario)]'}`}
          >
            {v === 'tablero' ? 'Tablero' : 'Lista'}
          </button>
        ))}
      </div>
      {porCobrar.length > 0 && (
        <button
          type="button"
          aria-pressed={soloPorCobrar}
          onClick={() => setSoloPorCobrar((v) => !v)}
          className={`mt-3 min-h-10 rounded-lg px-4 text-sm font-bold ${soloPorCobrar ? 'bg-[color:var(--pos-lateral)] text-white' : 'bg-[color:var(--pos-acento)] text-[color:var(--pos-lateral)]'}`}
        >
          Por cobrar ({porCobrar.length}) · {formatPrecio(porCobrar.reduce((a, p) => a + p.total, 0))}
          {soloPorCobrar ? ' · ver todos' : ''}
        </button>
      )}

      {!cargando && pedidos.length > 0 && (
        <BuscadorPedidos
          pedidos={pedidos}
          filtros={filtros}
          hoy={hoy}
          mostrados={pedidosFiltrados.length}
          onCambiar={(parcial) => setFiltros((f) => ({ ...f, ...parcial }))}
          onLimpiar={() => setFiltros(FILTROS_INICIALES)}
        />
      )}

      {cargando && <CargandoSkeleton filas={5} />}
      {error && (
        <p className="mt-6 text-sm text-red-600 dark:text-red-400">{error}</p>
      )}

      {!cargando && !error && pedidos.length === 0 && (
        <p className="mt-6 text-sm text-zinc-500 dark:text-zinc-400">
          Todavía no hay pedidos registrados.
        </p>
      )}

      {!cargando &&
        !error &&
        pedidos.length > 0 &&
        pedidosFiltrados.length === 0 && (
          <div className="animate-fade-up card-gradient mt-6 flex flex-col items-center rounded-3xl border border-dashed border-zinc-300 px-6 py-14 text-center dark:border-zinc-700">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-orange/15 text-accent-ink">
              <svg
                width="26"
                height="26"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.5-3.5M8.5 11h5" />
              </svg>
            </span>
            <p className="mt-4 text-lg font-semibold text-zinc-900 dark:text-zinc-50">
              Ningún pedido coincide
            </p>
            <p className="mt-1 max-w-sm text-sm text-zinc-500 dark:text-zinc-400">
              {filtros.texto.trim()
                ? `No encontramos pedidos para “${filtros.texto.trim()}” con los filtros actuales.`
                : 'No hay pedidos con los filtros actuales.'}{' '}
              Revisa la ortografía o prueba con menos palabras.
            </p>
            <button
              type="button"
              onClick={() => setFiltros(FILTROS_INICIALES)}
              className="btn-gradient btn-press mt-5 h-11 rounded-xl px-5 text-sm font-semibold text-white shadow-md shadow-brand-orange/25 outline-none focus-visible:ring-2 focus-visible:ring-brand-orange/60"
            >
              Limpiar filtros
            </button>
          </div>
        )}

      {!cargando && !error && pedidos.length > 0 && vista === 'tablero' && (
        <TableroPedidos
          pedidos={visibles}
          esAdmin={rol === 'admin'}
          cambiandoId={cambiandoEstadoId}
          accionesDe={accionesDe}
          onMover={cambiarEstado}
          onAviso={(m) => mostrar(m, true)}
        />
      )}

      {vista === 'lista' && (
      <div
        key={firmaBusqueda}
        className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3"
      >
        {visibles.map((p, indice) => (
          <TarjetaPedido
            key={p.id}
            pedido={p}
            indice={indice}
            resaltar={resaltar}
            coincidencias={coincidenciasOcultas(p, terminos)}
            esAdmin={rol === 'admin'}
            cambiandoEstado={cambiandoEstadoId === p.id}
            descargando={descargandoId === p.id}
            abriendoComprobante={abriendoComprobanteId === p.id}
            acciones={accionesDe(p)}
          />
        ))}
      </div>
      )}

      {pedidoDetalle && (
        <ModalBase
          titulo={nombreDelCliente(pedidoDetalle.cliente)}
          subtitulo={`#${pedidoDetalle.id.slice(0, 8)} · ${formatFecha(pedidoDetalle.created_at)}`}
          ancho="sm"
          onCerrar={() => setDetalleId(null)}
        >
          <span className="block text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Productos
          </span>
          <ul className="mt-1 space-y-0.5 text-sm text-zinc-600 dark:text-zinc-400">
            {pedidoDetalle.items.map((i, idx) => (
              <li
                key={i.variante_id ?? idx}
                className="flex justify-between gap-3"
              >
                <span>
                  {i.cantidad}× {etiquetaItem(i)}
                </span>
                <span className="shrink-0 tabular-nums text-zinc-500 dark:text-zinc-400">
                  {formatPrecio(i.precio_unitario * i.cantidad)}
                </span>
              </li>
            ))}
          </ul>
          {pedidoDetalle.direccion_entrega && (
            <p className="mt-3 border-t border-zinc-100 pt-2 text-xs text-zinc-500 dark:border-zinc-800/60 dark:text-zinc-400">
              Entrega: {pedidoDetalle.direccion_entrega}
            </p>
          )}
          <p className="mt-3 border-t border-zinc-100 pt-2 text-right text-lg font-bold tabular-nums text-accent-ink dark:border-zinc-800/60">
            {formatPrecio(pedidoDetalle.total)}
          </p>
        </ModalBase>
      )}

      {clienteEnEdicion && (
        <ModalEditarCliente
          key={clienteEnEdicion.id}
          cliente={clienteEnEdicion}
          otrosPedidos={
            pedidos.filter((p) => p.cliente.id === clienteEnEdicion.id).length
          }
          onCerrar={() => setClienteEnEdicion(null)}
          onGuardado={clienteGuardado}
        />
      )}

      {pedidoEnEdicion && (
        <ModalEditarPedido
          key={pedidoEnEdicion.id}
          pedido={pedidoEnEdicion}
          categorias={categorias}
          productos={productosCatalogo}
          onCerrar={() => setPedidoEnEdicion(null)}
          onGuardado={pedidoGuardado}
        />
      )}

      {pedidoACobrar && (
        <ModalCobrarPedido
          key={pedidoACobrar.id}
          total={pedidoACobrar.total}
          cobrando={cobrando}
          error={errorCobro}
          onConfirmar={cobrarPedido}
          onCerrar={() => setPedidoACobrar(null)}
        />
      )}

      {pedidoAEliminar && (
        <ModalConfirmar
          titulo="¿Eliminar este pedido?"
          descripcion={
            <>
              Pedido de{' '}
              <span className="font-medium text-zinc-700 dark:text-zinc-300">
                {pedidoAEliminar.cliente.nombre
                  ? nombreDelCliente(pedidoAEliminar.cliente)
                  : 'cliente sin nombre'}
              </span>{' '}
              por {formatPrecio(pedidoAEliminar.total)}. Esta acción no se puede
              deshacer.
            </>
          }
          textoConfirmar="Eliminar"
          peligro
          cargando={eliminando}
          onConfirmar={confirmarEliminarPedido}
          onCancelar={() => setPedidoAEliminar(null)}
        />
      )}

      {pedidoACancelar && (
        <ModalConfirmar
          titulo="¿Cancelar este pedido?"
          descripcion={
            <>
              Pedido de{' '}
              <span className="font-medium text-zinc-700 dark:text-zinc-300">
                {pedidoACancelar.cliente.nombre
                  ? nombreDelCliente(pedidoACancelar.cliente)
                  : 'cliente sin nombre'}
              </span>{' '}
              por {formatPrecio(pedidoACancelar.total)}. El stock vuelve al
              inventario
              {pedidoACancelar.canal === 'whatsapp'
                ? ' y al cliente le llega el aviso por WhatsApp'
                : ''}
              .
            </>
          }
          textoConfirmar="Cancelar pedido"
          textoCancelar="Volver"
          peligro
          cargando={cambiandoEstadoId === pedidoACancelar.id}
          onConfirmar={() => cambiarEstado(pedidoACancelar, 'cancelado')}
          onCancelar={() => setPedidoACancelar(null)}
        />
      )}

      <AvisoFlotante aviso={aviso} />
    </div>
  );
}

export default function PedidosPage() {
  return <PedidosInterno />;
}
