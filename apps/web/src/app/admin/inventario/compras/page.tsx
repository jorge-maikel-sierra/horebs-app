'use client';

import { useEffect, useMemo, useState } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';
import CargandoSkeleton from '@/components/CargandoSkeleton';
import EstadoVacio from '@/components/EstadoVacio';
import EncabezadoInventario from '@/components/inventario/EncabezadoInventario';
import CompraItem from '@/components/inventario/CompraItem';
import FacturaModal from '@/components/inventario/FacturaModal';
import { BOTON_PRIMARIO, CAMPO, LISTA, PAGINA } from '@/components/inventario/estilos';
import type { Compra, DetalleCompra, InsumoBasico } from '@/components/inventario/compras-tipos';

type EstadoLinea = DetalleCompra['estado_procesado'];

export default function InventarioComprasPage() {
  const [compras, setCompras] = useState<Compra[]>([]);
  const [insumos, setInsumos] = useState<InsumoBasico[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [procesandoId, setProcesandoId] = useState<string | null>(null);
  const [creando, setCreando] = useState(false);
  const [soloPendientes, setSoloPendientes] = useState(false);
  const [busqueda, setBusqueda] = useState('');

  useEffect(() => {
    Promise.all([
      adminFetch('/inventario/compras').then((r) => r.json()),
      adminFetch('/inventario/insumos').then((r) => r.json()),
    ])
      .then(([c, i]) => {
        setCompras(c);
        setInsumos(i);
      })
      .catch(() => setError('No se pudieron cargar las compras.'))
      .finally(() => setCargando(false));
  }, []);

  function cambiarDetalle(compraId: string, detalleId: string, cambios: Partial<DetalleCompra>) {
    setCompras((prev) =>
      prev.map((c) =>
        c.id === compraId
          ? { ...c, detalle: c.detalle.map((d) => (d.id === detalleId ? { ...d, ...cambios } : d)) }
          : c,
      ),
    );
  }

  async function vincularInsumo(compraId: string, detalleId: string, insumoId: string) {
    if (!insumoId) return;
    const res = await adminFetch(`/inventario/compras/detalles/${detalleId}`, {
      method: 'PATCH',
      body: JSON.stringify({ insumo_id: insumoId }),
    });
    if (!res.ok) return;
    const insumo = insumos.find((i) => i.id === insumoId);
    cambiarDetalle(compraId, detalleId, { insumo_id: insumoId, insumo_nombre: insumo?.nombre ?? null });
  }

  async function cambiarEstado(compraId: string, detalleId: string, estado: EstadoLinea) {
    const res = await adminFetch(`/inventario/compras/detalles/${detalleId}`, {
      method: 'PATCH',
      body: JSON.stringify({ estado }),
    });
    if (!res.ok) throw new Error(await leerErrorApi(res, 'No se pudo actualizar la línea.'));
    cambiarDetalle(compraId, detalleId, {
      estado_procesado: estado,
      ...(estado === 'procesado' ? { fecha_procesado: new Date().toISOString() } : {}),
    });
  }

  async function procesarLinea(compraId: string, detalleId: string) {
    setProcesandoId(detalleId);
    setError(null);
    try {
      await cambiarEstado(compraId, detalleId, 'procesado');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo procesar la línea.');
    } finally {
      setProcesandoId(null);
    }
  }

  async function excluirLinea(compraId: string, detalleId: string) {
    try {
      await cambiarEstado(compraId, detalleId, 'excluido');
    } catch {
      setError('No se pudo excluir la línea.');
    }
  }

  const pendientes = compras.filter((c) => c.detalle.some((d) => d.estado_procesado === 'pendiente')).length;
  const proveedores = useMemo(() => [...new Set(compras.map((c) => c.proveedor))], [compras]);
  const visibles = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return compras.filter(
      (c) =>
        (!soloPendientes || c.detalle.some((d) => d.estado_procesado === 'pendiente')) &&
        (!q || `${c.proveedor} ${c.numero_factura ?? ''}`.toLowerCase().includes(q)),
    );
  }, [compras, soloPendientes, busqueda]);

  return (
    <div className={PAGINA}>
      <EncabezadoInventario
        descripcion="Facturas de proveedores. Al procesar una línea, el stock sube."
        accion={
          <button type="button" onClick={() => setCreando(true)} className={BOTON_PRIMARIO}>
            Registrar factura
          </button>
        }
      />

      {!cargando && compras.length > 0 && (
        <div className="mt-4 flex items-center gap-2">
          <button
            type="button"
            aria-pressed={soloPendientes}
            onClick={() => setSoloPendientes((v) => !v)}
            className={`min-h-10 shrink-0 rounded-lg border px-3 text-sm font-semibold transition-colors ${
              soloPendientes
                ? 'border-[color:var(--pos-primario)] bg-[color:var(--pos-suave)] text-[color:var(--pos-texto)]'
                : 'border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] text-[color:var(--pos-secundario)]'
            }`}
          >
            Por procesar <span className="tabular-nums">({pendientes})</span>
          </button>
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar proveedor o factura"
            aria-label="Buscar proveedor o factura"
            className={`${CAMPO} flex-1 sm:max-w-xs`}
          />
        </div>
      )}

      {cargando && <CargandoSkeleton />}
      {error && <p role="alert" className="mt-4 text-sm text-[color:var(--pos-error)]">{error}</p>}
      {!cargando && !error && compras.length === 0 && (
        <EstadoVacio>Aún no hay facturas. Registra la primera con «Registrar factura».</EstadoVacio>
      )}
      {!cargando && compras.length > 0 && visibles.length === 0 && (
        <EstadoVacio>Ninguna factura coincide con lo que buscas.</EstadoVacio>
      )}

      {visibles.length > 0 && (
        <ul className={`mt-4 ${LISTA}`}>
          {visibles.map((c) => (
            <CompraItem
              key={c.id}
              compra={c}
              insumos={insumos}
              procesandoId={procesandoId}
              onVincular={(d, i) => vincularInsumo(c.id, d, i)}
              onProcesar={(d) => procesarLinea(c.id, d)}
              onExcluir={(d) => excluirLinea(c.id, d)}
            />
          ))}
        </ul>
      )}

      {creando && (
        <FacturaModal
          insumos={insumos}
          proveedores={proveedores}
          onCerrar={() => setCreando(false)}
          onCreada={(nueva) => {
            setCompras((prev) => [nueva, ...prev]);
            setCreando(false);
          }}
        />
      )}
    </div>
  );
}
