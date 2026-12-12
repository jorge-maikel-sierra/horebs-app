'use client';

import { useEffect, useState } from 'react';
import ModalBase from '@/components/ModalBase';
import { adminFetch } from '@/lib/admin-fetch';
import { formatPrecio, formatFecha } from '@/lib/formato';
import InventarioTabs from '@/components/InventarioTabs';
import CargandoSkeleton from '@/components/CargandoSkeleton';
import { leerErrorApi } from '@/lib/error-api';

type Insumo = { id: string; nombre: string };

type DetalleCompra = {
  id: string;
  insumo_id: string | null;
  insumo_nombre: string | null;
  producto_comprado: string;
  cantidad: number;
  unidad_medida_compra: 'kg' | 'g' | 'unidad';
  valor_unitario: number;
  total_linea: number;
  estado_procesado: 'pendiente' | 'procesado' | 'excluido';
  fecha_procesado: string | null;
};

type Compra = {
  id: string;
  numero_factura: string | null;
  proveedor: string;
  fecha: string;
  subtotal: number;
  otros_cargos: number;
  metodo_pago: string;
  categoria: string | null;
  created_at: string;
  detalle: DetalleCompra[];
};

type LineaForm = {
  insumo_id: string;
  producto_comprado: string;
  cantidad: string;
  unidad_medida_compra: 'kg' | 'g' | 'unidad';
  valor_unitario: string;
};

const LINEA_VACIA: LineaForm = {
  insumo_id: '',
  producto_comprado: '',
  cantidad: '',
  unidad_medida_compra: 'kg',
  valor_unitario: '',
};

const METODOS_PAGO = ['efectivo', 'transferencia', 'tarjeta'] as const;

// El negocio opera en hora de Bogotá — usar toISOString() acá daría la
// fecha en UTC, que ya es "mañana" desde ~7pm hora local en adelante.
function fechaHoyBogota(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
}

const ESTADO_LABEL: Record<string, string> = {
  pendiente: 'Pendiente',
  procesado: 'Procesado',
  excluido: 'Excluido',
};
const ESTADO_COLOR: Record<string, string> = {
  pendiente: 'bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-400',
  procesado: 'bg-green-100 text-green-800 dark:bg-green-950/40 dark:text-green-400',
  excluido: 'bg-[color:var(--pos-fondo)] text-[color:var(--pos-secundario)]',
};

export default function InventarioComprasPage() {
  const [compras, setCompras] = useState<Compra[]>([]);
  const [insumos, setInsumos] = useState<Insumo[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [procesandoId, setProcesandoId] = useState<string | null>(null);

  const [mostrarForm, setMostrarForm] = useState(false);
  const [proveedor, setProveedor] = useState('');
  const [numeroFactura, setNumeroFactura] = useState('');
  const [fecha, setFecha] = useState(fechaHoyBogota);
  const [otrosCargos, setOtrosCargos] = useState('0');
  const [metodoPago, setMetodoPago] = useState<(typeof METODOS_PAGO)[number]>('efectivo');
  const [categoria, setCategoria] = useState('');
  const [lineas, setLineas] = useState<LineaForm[]>([{ ...LINEA_VACIA }]);
  const [guardando, setGuardando] = useState(false);
  const [errorForm, setErrorForm] = useState<string | null>(null);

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

  function actualizarLinea(idx: number, cambios: Partial<LineaForm>) {
    setLineas((prev) => prev.map((l, i) => (i === idx ? { ...l, ...cambios } : l)));
  }

  const subtotalCalculado = lineas.reduce((acc, l) => {
    const cantidad = Number(l.cantidad) || 0;
    const valor = Number(l.valor_unitario) || 0;
    return acc + cantidad * valor;
  }, 0);

  async function crearCompra() {
    setErrorForm(null);
    if (!proveedor.trim()) {
      setErrorForm('Falta el proveedor.');
      return;
    }
    const detalle = lineas.filter((l) => l.producto_comprado.trim());
    if (detalle.length === 0) {
      setErrorForm('Agrega al menos una línea.');
      return;
    }
    setGuardando(true);
    try {
      const res = await adminFetch('/inventario/compras', {
        method: 'POST',
        body: JSON.stringify({
          proveedor,
          numero_factura: numeroFactura || undefined,
          fecha,
          subtotal: subtotalCalculado,
          otros_cargos: Number(otrosCargos) || 0,
          metodo_pago: metodoPago,
          categoria: categoria || undefined,
          detalle: detalle.map((l) => ({
            insumo_id: l.insumo_id || undefined,
            producto_comprado: l.producto_comprado,
            cantidad: Number(l.cantidad),
            unidad_medida_compra: l.unidad_medida_compra,
            valor_unitario: Number(l.valor_unitario),
          })),
        }),
      });
      if (!res.ok) {
        throw new Error(
          await leerErrorApi(res, 'No se pudo registrar la compra.'),
        );
      }
      const nueva: Compra = await res.json();
      setCompras((prev) => [nueva, ...prev]);
      setMostrarForm(false);
      setProveedor('');
      setNumeroFactura('');
      setOtrosCargos('0');
      setCategoria('');
      setLineas([{ ...LINEA_VACIA }]);
    } catch (err) {
      setErrorForm(err instanceof Error ? err.message : 'No se pudo registrar la compra.');
    } finally {
      setGuardando(false);
    }
  }

  async function vincularInsumo(compraId: string, detalleId: string, insumoId: string) {
    if (!insumoId) return;
    const res = await adminFetch(`/inventario/compras/detalles/${detalleId}`, {
      method: 'PATCH',
      body: JSON.stringify({ insumo_id: insumoId }),
    });
    if (!res.ok) return;
    const insumo = insumos.find((i) => i.id === insumoId);
    setCompras((prev) =>
      prev.map((c) =>
        c.id === compraId
          ? {
              ...c,
              detalle: c.detalle.map((d) =>
                d.id === detalleId ? { ...d, insumo_id: insumoId, insumo_nombre: insumo?.nombre ?? null } : d,
              ),
            }
          : c,
      ),
    );
  }

  async function procesarLinea(compraId: string, detalleId: string) {
    setProcesandoId(detalleId);
    setError(null);
    try {
      const res = await adminFetch(`/inventario/compras/detalles/${detalleId}`, {
        method: 'PATCH',
        body: JSON.stringify({ estado: 'procesado' }),
      });
      if (!res.ok) {
        throw new Error(
          await leerErrorApi(res, 'No se pudo procesar la línea.'),
        );
      }
      setCompras((prev) =>
        prev.map((c) =>
          c.id === compraId
            ? {
                ...c,
                detalle: c.detalle.map((d) =>
                  d.id === detalleId
                    ? { ...d, estado_procesado: 'procesado', fecha_procesado: new Date().toISOString() }
                    : d,
                ),
              }
            : c,
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo procesar la línea.');
    } finally {
      setProcesandoId(null);
    }
  }

  async function excluirLinea(compraId: string, detalleId: string) {
    const res = await adminFetch(`/inventario/compras/detalles/${detalleId}`, {
      method: 'PATCH',
      body: JSON.stringify({ estado: 'excluido' }),
    });
    if (!res.ok) return;
    setCompras((prev) =>
      prev.map((c) =>
        c.id === compraId
          ? {
              ...c,
              detalle: c.detalle.map((d) => (d.id === detalleId ? { ...d, estado_procesado: 'excluido' } : d)),
            }
          : c,
      ),
    );
  }

  return (
    <div className="flex-1 bg-[color:var(--pos-fondo)] p-4 text-[color:var(--pos-texto)] sm:p-6 lg:p-8">
      <h1 className="text-2xl font-bold text-[color:var(--pos-texto)]">Inventario</h1>
      <p className="mt-1 text-sm text-[color:var(--pos-secundario)]">
        Materia prima, compras y recetas.
      </p>
      <InventarioTabs />

      <div className="mt-6 flex justify-end">
        <button
          type="button"
          onClick={() => setMostrarForm(true)}
          className="rounded-md bg-[color:var(--pos-primario)] px-3 py-1.5 text-sm font-semibold text-white hover:opacity-90"
        >
          + Registrar factura
        </button>
      </div>

      {mostrarForm && (
        <ModalBase
          titulo="Registrar factura"
          ancho="lg"
          cerrarConFondo={false}
          bloqueado={guardando}
          onCerrar={() => setMostrarForm(false)}
          pie={
            <div className="flex justify-end gap-2">
              <button
                type="button"
                disabled={guardando}
                onClick={() => setMostrarForm(false)}
                className="btn-press min-h-10 rounded-lg border border-[color:var(--pos-borde)] px-4 text-sm font-semibold"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={guardando}
                onClick={crearCompra}
                className="btn-press min-h-10 rounded-lg bg-[color:var(--pos-primario)] px-4 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
              >
                {guardando ? 'Guardando…' : 'Registrar factura'}
              </button>
            </div>
          }
        >
        <div className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-3">
            <input
              value={proveedor}
              onChange={(e) => setProveedor(e.target.value)}
              placeholder="Proveedor"
              className="rounded-md border px-2 py-1.5 text-sm border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)]"
            />
            <input
              value={numeroFactura}
              onChange={(e) => setNumeroFactura(e.target.value)}
              placeholder="N° factura (opcional)"
              className="rounded-md border px-2 py-1.5 text-sm border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)]"
            />
            <input
              type="date"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              onClick={(e) => {
                // Sin esto, el picker nativo solo se abre si el clic cae
                // justo en el ícono de calendario, no en el resto del input.
                try {
                  e.currentTarget.showPicker();
                } catch {
                  // Safari no implementa showPicker() — el input igual
                  // funciona a mano, solo no se abre el picker con un clic.
                }
              }}
              className="[color-scheme:light] dark:[color-scheme:dark] rounded-md border px-2 py-1.5 text-sm border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)]"
            />
            <input
              value={categoria}
              onChange={(e) => setCategoria(e.target.value)}
              placeholder="Categoría (ej: Harinas y Granos)"
              className="rounded-md border px-2 py-1.5 text-sm border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)]"
            />
            <input
              type="number"
              min={0}
              value={otrosCargos}
              onChange={(e) => setOtrosCargos(e.target.value)}
              placeholder="Otros cargos (IVA, flete)"
              className="rounded-md border px-2 py-1.5 text-sm border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)]"
            />
            <select
              value={metodoPago}
              onChange={(e) => setMetodoPago(e.target.value as (typeof METODOS_PAGO)[number])}
              className="rounded-md border px-2 py-1.5 text-sm capitalize border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)]"
            >
              {METODOS_PAGO.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>

          <div>
            <p className="text-xs font-medium text-[color:var(--pos-secundario)]">Líneas</p>
            <div className="mt-2 space-y-2">
              {lineas.map((l, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-1 gap-2 sm:grid-cols-2"
                >
                  <input
                    value={l.producto_comprado}
                    onChange={(e) => actualizarLinea(idx, { producto_comprado: e.target.value })}
                    placeholder="Descripción (de la factura)"
                    className="min-w-0 rounded-md border px-2 py-1.5 text-sm border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)]"
                  />
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={l.cantidad}
                    onChange={(e) => actualizarLinea(idx, { cantidad: e.target.value })}
                    placeholder="Cantidad"
                    className="min-w-0 rounded-md border px-2 py-1.5 text-sm border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)]"
                  />
                  <select
                    value={l.unidad_medida_compra}
                    onChange={(e) =>
                      actualizarLinea(idx, {
                        unidad_medida_compra: e.target.value as 'kg' | 'g' | 'unidad',
                      })
                    }
                    className="min-w-0 rounded-md border px-2 py-1.5 text-sm border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)]"
                  >
                    <option value="kg">kg</option>
                    <option value="g">g</option>
                    <option value="unidad">unidad</option>
                  </select>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={l.valor_unitario}
                    onChange={(e) => actualizarLinea(idx, { valor_unitario: e.target.value })}
                    placeholder="Valor unitario"
                    className="min-w-0 rounded-md border px-2 py-1.5 text-sm border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)]"
                  />
                  <select
                    value={l.insumo_id}
                    onChange={(e) => actualizarLinea(idx, { insumo_id: e.target.value })}
                    className="min-w-0 rounded-md border px-2 py-1.5 text-sm border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)]"
                  >
                    <option value="">Sin insumo (vincular después)</option>
                    {insumos.map((i) => (
                      <option key={i.id} value={i.id}>
                        {i.nombre}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setLineas((prev) => prev.filter((_, i) => i !== idx))}
                    className="rounded-md border px-2 py-1.5 text-xs text-red-600 border-[color:var(--pos-borde)] dark:text-red-400"
                  >
                    Quitar
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setLineas((prev) => [...prev, { ...LINEA_VACIA }])}
              className="mt-2 text-xs text-accent-ink underline"
            >
              + Agregar línea
            </button>
          </div>

          <p className="text-sm text-[color:var(--pos-secundario)]">
            Subtotal: <span className="font-semibold">{formatPrecio(subtotalCalculado)}</span>
          </p>

          {errorForm && <p role="alert" className="text-xs text-red-600 dark:text-red-400">{errorForm}</p>}
        </div>
        </ModalBase>
      )}

      {cargando && <CargandoSkeleton />}
      {error && <p className="mt-6 text-sm text-red-600 dark:text-red-400">{error}</p>}
      {!cargando && !error && compras.length === 0 && (
        <p className="mt-6 text-sm text-[color:var(--pos-secundario)]">
          Todavía no hay compras registradas.
        </p>
      )}

      <ul className="mt-6 divide-y divide-[color:var(--pos-borde)] overflow-hidden rounded-2xl border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)]">
        {compras.map((c) => (
          <li key={c.id} className="px-4 py-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-semibold text-[color:var(--pos-texto)]">{c.proveedor}</span>
                {c.numero_factura && (
                  <span className="ml-2 text-sm text-[color:var(--pos-secundario)]">
                    Fact. {c.numero_factura}
                  </span>
                )}
              </div>
              <span className="text-sm text-[color:var(--pos-secundario)]">{formatFecha(c.fecha)}</span>
            </div>
            <p className="mt-0.5 text-sm text-[color:var(--pos-secundario)]">
              {formatPrecio(c.subtotal)}
              {c.otros_cargos > 0 && ` + ${formatPrecio(c.otros_cargos)} otros cargos`} ·{' '}
              <span className="capitalize">{c.metodo_pago}</span>
              {c.categoria && ` · ${c.categoria}`}
            </p>

            <ul className="mt-3 space-y-1.5">
              {c.detalle.map((d) => (
                <li
                  key={d.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[color:var(--pos-borde)] px-2 py-1.5 text-sm"
                >
                  <div className="min-w-0">
                    <span className="font-medium">{d.producto_comprado}</span>
                    <span className="ml-2 text-[color:var(--pos-secundario)]">
                      {d.cantidad} {d.unidad_medida_compra} × {formatPrecio(d.valor_unitario)} ={' '}
                      {formatPrecio(d.total_linea)}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${ESTADO_COLOR[d.estado_procesado]}`}
                    >
                      {ESTADO_LABEL[d.estado_procesado]}
                    </span>
                    {d.estado_procesado === 'pendiente' && (
                      <>
                        {d.insumo_id ? (
                          <span className="text-xs text-[color:var(--pos-secundario)]">
                            {d.insumo_nombre}
                          </span>
                        ) : (
                          <select
                            defaultValue=""
                            onChange={(e) => vincularInsumo(c.id, d.id, e.target.value)}
                            className="rounded-md border px-1.5 py-0.5 text-xs border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)]"
                          >
                            <option value="" disabled>
                              Vincular insumo…
                            </option>
                            {insumos.map((i) => (
                              <option key={i.id} value={i.id}>
                                {i.nombre}
                              </option>
                            ))}
                          </select>
                        )}
                        <button
                          type="button"
                          disabled={!d.insumo_id || procesandoId === d.id}
                          onClick={() => procesarLinea(c.id, d.id)}
                          className="rounded-md bg-[color:var(--pos-primario)] px-2 py-1 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-40"
                        >
                          {procesandoId === d.id ? 'Procesando…' : 'Procesar'}
                        </button>
                        <button
                          type="button"
                          onClick={() => excluirLinea(c.id, d.id)}
                          className="text-xs text-[color:var(--pos-secundario)] underline"
                        >
                          Excluir
                        </button>
                      </>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
    </div>
  );
}
