'use client';

import { useState } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';
import { formatPrecio } from '@/lib/formato';
import ModalBase from '@/components/ModalBase';
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, CAMPO, ETIQUETA } from './estilos';
import type { Compra, InsumoBasico, UnidadCompra } from './compras-tipos';

type LineaForm = {
  insumo_id: string;
  producto_comprado: string;
  cantidad: string;
  unidad_medida_compra: UnidadCompra;
  valor_unitario: string;
};

const LINEA_VACIA: LineaForm = {
  insumo_id: '',
  producto_comprado: '',
  cantidad: '',
  unidad_medida_compra: 'kg',
  valor_unitario: '',
};

const METODOS_PAGO = [
  ['efectivo', 'Efectivo'],
  ['transferencia', 'Transferencia'],
  ['tarjeta', 'Tarjeta'],
] as const;

// El negocio opera en hora de Bogotá — usar toISOString() acá daría la
// fecha en UTC, que ya es "mañana" desde ~7pm hora local en adelante.
function fechaHoyBogota(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
}

function totalLinea(l: LineaForm): number {
  return (Number(l.cantidad) || 0) * (Number(l.valor_unitario) || 0);
}

export default function FacturaModal({
  insumos,
  proveedores,
  onCreada,
  onCerrar,
}: {
  insumos: InsumoBasico[];
  proveedores: string[];
  onCreada: (compra: Compra) => void;
  onCerrar: () => void;
}) {
  const [proveedor, setProveedor] = useState('');
  const [numeroFactura, setNumeroFactura] = useState('');
  const [fecha, setFecha] = useState(fechaHoyBogota);
  const [otrosCargos, setOtrosCargos] = useState('');
  const [metodoPago, setMetodoPago] = useState<(typeof METODOS_PAGO)[number][0]>('efectivo');
  const [categoria, setCategoria] = useState('');
  const [lineas, setLineas] = useState<LineaForm[]>([{ ...LINEA_VACIA }]);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const subtotal = lineas.reduce((acc, l) => acc + totalLinea(l), 0);
  const total = subtotal + (Number(otrosCargos) || 0);

  function cambiarLinea(idx: number, cambios: Partial<LineaForm>) {
    setLineas((prev) => prev.map((l, i) => (i === idx ? { ...l, ...cambios } : l)));
  }

  async function crear() {
    setError(null);
    if (!proveedor.trim()) {
      setError('Escribe el proveedor.');
      return;
    }
    const detalle = lineas.filter((l) => l.producto_comprado.trim());
    if (detalle.length === 0) {
      setError('Agrega al menos una línea con su descripción.');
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
          subtotal,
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
      if (!res.ok) throw new Error(await leerErrorApi(res, 'No se pudo registrar la factura.'));
      onCreada(await res.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar la factura.');
      setGuardando(false);
    }
  }

  return (
    <ModalBase
      titulo="Registrar factura"
      subtitulo="Las líneas suman stock cuando las procesas."
      ancho="lg"
      cerrarConFondo={false}
      bloqueado={guardando}
      onCerrar={onCerrar}
      pie={
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 text-sm text-[color:var(--pos-secundario)]">
            Total <strong className="tabular-nums text-[color:var(--pos-texto)]">{formatPrecio(total)}</strong>
          </p>
          <div className="flex shrink-0 gap-2">
            <button type="button" disabled={guardando} onClick={onCerrar} className={BOTON_SECUNDARIO}>
              Cancelar
            </button>
            <button type="button" disabled={guardando} onClick={crear} className={BOTON_PRIMARIO}>
              {guardando ? 'Guardando…' : 'Registrar'}
            </button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          <div className="col-span-2 sm:col-span-1">
            <label htmlFor="fa-proveedor" className={ETIQUETA}>Proveedor</label>
            <input
              id="fa-proveedor"
              list="fa-proveedores"
              value={proveedor}
              onChange={(e) => setProveedor(e.target.value)}
              className={CAMPO}
            />
            <datalist id="fa-proveedores">
              {proveedores.map((p) => (
                <option key={p} value={p} />
              ))}
            </datalist>
          </div>
          <div>
            <label htmlFor="fa-fecha" className={ETIQUETA}>Fecha</label>
            <input
              id="fa-fecha"
              type="date"
              value={fecha}
              onChange={(e) => setFecha(e.target.value)}
              onClick={(e) => {
                // Sin esto, el picker nativo solo se abre si el clic cae
                // justo en el ícono de calendario, no en el resto del input.
                try {
                  e.currentTarget.showPicker();
                } catch {
                  // Safari no implementa showPicker(): el input igual funciona a mano.
                }
              }}
              className={`${CAMPO} [color-scheme:light] dark:[color-scheme:dark]`}
            />
          </div>
          <div>
            <label htmlFor="fa-numero" className={ETIQUETA}>N° de factura</label>
            <input id="fa-numero" value={numeroFactura} onChange={(e) => setNumeroFactura(e.target.value)} className={CAMPO} />
          </div>
          <div>
            <label htmlFor="fa-categoria" className={ETIQUETA}>Categoría</label>
            <input
              id="fa-categoria"
              value={categoria}
              onChange={(e) => setCategoria(e.target.value)}
              placeholder="Ej: Harinas y granos"
              className={CAMPO}
            />
          </div>
          <div>
            <label htmlFor="fa-otros" className={ETIQUETA}>Otros cargos</label>
            <input
              id="fa-otros"
              type="number"
              min={0}
              inputMode="decimal"
              value={otrosCargos}
              onChange={(e) => setOtrosCargos(e.target.value)}
              placeholder="IVA, flete"
              className={CAMPO}
            />
          </div>
        </div>

        <div role="group" aria-label="Método de pago" className="grid grid-cols-3 gap-1 rounded-xl bg-[color:var(--pos-skeleton)] p-1">
          {METODOS_PAGO.map(([valor, etiqueta]) => (
            <button
              key={valor}
              type="button"
              aria-pressed={metodoPago === valor}
              onClick={() => setMetodoPago(valor)}
              className={`min-h-9 rounded-lg px-2 text-sm font-semibold transition-colors ${
                metodoPago === valor
                  ? 'bg-[color:var(--pos-superficie)] text-[color:var(--pos-texto)] shadow-sm'
                  : 'text-[color:var(--pos-secundario)]'
              }`}
            >
              {etiqueta}
            </button>
          ))}
        </div>

        <div>
          <h3 className="text-sm font-bold">Líneas de la factura</h3>
          <ul className="mt-2 space-y-3">
            {lineas.map((l, idx) => (
              <li key={idx} className="space-y-2 rounded-xl border border-[color:var(--pos-borde)] p-3">
                <input
                  value={l.producto_comprado}
                  onChange={(e) => cambiarLinea(idx, { producto_comprado: e.target.value })}
                  placeholder="Qué compraste (como sale en la factura)"
                  aria-label={`Descripción de la línea ${idx + 1}`}
                  className={CAMPO}
                />
                <div className="grid grid-cols-[1fr_5.5rem_1fr] gap-2">
                  <input
                    type="number"
                    min={0}
                    step="any"
                    inputMode="decimal"
                    value={l.cantidad}
                    onChange={(e) => cambiarLinea(idx, { cantidad: e.target.value })}
                    placeholder="Cantidad"
                    aria-label={`Cantidad de la línea ${idx + 1}`}
                    className={CAMPO}
                  />
                  <select
                    value={l.unidad_medida_compra}
                    onChange={(e) => cambiarLinea(idx, { unidad_medida_compra: e.target.value as UnidadCompra })}
                    aria-label={`Unidad de la línea ${idx + 1}`}
                    className={CAMPO}
                  >
                    <option value="kg">kg</option>
                    <option value="g">g</option>
                    <option value="unidad">unidad</option>
                  </select>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    inputMode="decimal"
                    value={l.valor_unitario}
                    onChange={(e) => cambiarLinea(idx, { valor_unitario: e.target.value })}
                    placeholder="Precio c/u"
                    aria-label={`Precio por unidad de la línea ${idx + 1}`}
                    className={CAMPO}
                  />
                </div>
                <select
                  value={l.insumo_id}
                  onChange={(e) => cambiarLinea(idx, { insumo_id: e.target.value })}
                  aria-label={`Insumo de la línea ${idx + 1}`}
                  className={CAMPO}
                >
                  <option value="">Vincular el insumo después</option>
                  {insumos.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.nombre}
                    </option>
                  ))}
                </select>
                <div className="flex items-center justify-between text-sm">
                  <span className="tabular-nums text-[color:var(--pos-secundario)]">{formatPrecio(totalLinea(l))}</span>
                  {lineas.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setLineas((prev) => prev.filter((_, i) => i !== idx))}
                      className="min-h-8 px-1 font-semibold text-[color:var(--pos-error)]"
                    >
                      Quitar línea
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => setLineas((prev) => [...prev, { ...LINEA_VACIA }])}
            className="mt-3 min-h-9 text-sm font-semibold text-accent-ink underline"
          >
            Agregar línea
          </button>
        </div>

        {error && (
          <p role="alert" className="text-xs text-[color:var(--pos-error)]">
            {error}
          </p>
        )}
      </div>
    </ModalBase>
  );
}
