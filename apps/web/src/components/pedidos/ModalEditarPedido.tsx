'use client';

import { useId, useMemo, useState, type FormEvent } from 'react';
import ModalBase from '@/components/ModalBase';
import ModalConfirmar from '@/components/ModalConfirmar';
import { claseCampo } from '@/components/formulario/estilos';
import { adminFetch } from '@/lib/admin-fetch';
import { formatPrecio } from '@/lib/formato';
import { coincide, plegar } from '@/lib/pedidos-busqueda';
import {
  etiquetaItem,
  nombreDelCliente,
  type Categoria,
  type ItemEdit,
  type PedidoAdmin,
  type Producto,
  type Variante,
} from './tipos';
import { leerErrorApi } from '@/lib/error-api';
import { partesMixto } from '@/lib/pago-mixto';
import CampoEfectivoMixto from './CampoEfectivoMixto';

const METODOS = [
  { valor: 'efectivo', texto: 'Efectivo' },
  { valor: 'transferencia', texto: 'Transferencia' },
  { valor: 'tarjeta', texto: 'Tarjeta' },
  { valor: 'mixto', texto: 'Efectivo + transferencia' },
] as const;

const FECHA = new Intl.DateTimeFormat('es-CO', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'America/Bogota',
});

const PASO =
  'presionable flex h-11 w-11 items-center justify-center rounded-control text-titular text-tinta transition-colors hover:border-acento-tinta bg-relleno';

function firma(items: ItemEdit[], metodo: string) {
  return JSON.stringify([
    metodo,
    items.map((i) => [
      i.variante_id,
      i.producto_nombre,
      i.cantidad,
      i.precio_unitario,
    ]),
  ]);
}

function Seccion({
  titulo,
  children,
}: {
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h3 className="mb-2 text-nota font-bold text-tinta-2">
        {titulo}
      </h3>
      {children}
    </section>
  );
}

export default function ModalEditarPedido({
  pedido,
  categorias,
  productos,
  onCerrar,
  onGuardado,
}: {
  pedido: PedidoAdmin;
  categorias: Categoria[];
  productos: Producto[];
  onCerrar: () => void;
  onGuardado: (pedido: PedidoAdmin) => void;
}) {
  const uid = useId();
  const idForm = `${uid}-form`;

  const [items, setItems] = useState<ItemEdit[]>(() =>
    pedido.items.map((i) => ({
      ...i,
      id: i.variante_id ?? crypto.randomUUID(),
    })),
  );
  const [metodo, setMetodo] = useState(pedido.metodo_pago);
  const [efectivoMixto, setEfectivoMixto] = useState(pedido.pago_efectivo ? String(pedido.pago_efectivo) : '');
  const [base] = useState(() =>
    firma(
      pedido.items.map((i) => ({ ...i, id: '' })),
      pedido.metodo_pago,
    ),
  );
  const [categoriaId, setCategoriaId] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const [nombrePers, setNombrePers] = useState('');
  const [precioPers, setPrecioPers] = useState('');
  const [errorPers, setErrorPers] = useState<string | null>(null);
  const [editandoPrecioId, setEditandoPrecioId] = useState<string | null>(null);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [confirmarDescarte, setConfirmarDescarte] = useState(false);

  const sucio = firma(items, metodo) !== base;
  const subtotal = items.reduce(
    (s, i) => s + i.precio_unitario * i.cantidad,
    0,
  );
  const total = subtotal + pedido.costo_domicilio;

  const disponibles = useMemo(() => {
    const q = plegar(busqueda.trim());
    if (!q && !categoriaId) return null;
    return productos
      .filter((p) => (categoriaId ? p.categoria_id === categoriaId : true))
      .filter((p) => !q || coincide(plegar(p.nombre), q))
      .filter((p) => p.variantes.length > 0);
  }, [productos, categoriaId, busqueda]);

  function cambiarCantidad(id: string, cantidad: number) {
    setItems((prev) =>
      cantidad <= 0
        ? prev.filter((i) => i.id !== id)
        : prev.map((i) => (i.id === id ? { ...i, cantidad } : i)),
    );
  }

  function agregar(producto: Producto, variante: Variante) {
    setErrorGeneral(null);
    setItems((prev) => {
      const existente = prev.find((i) => i.variante_id === variante.id);
      if (existente) {
        return prev.map((i) =>
          i.variante_id === variante.id
            ? { ...i, cantidad: i.cantidad + 1 }
            : i,
        );
      }
      return [
        ...prev,
        {
          id: variante.id,
          variante_id: variante.id,
          producto_nombre: producto.nombre,
          variante_nombre: variante.nombre,
          cantidad: 1,
          precio_unitario: variante.precio_oferta ?? variante.precio,
        },
      ];
    });
  }

  function agregarPersonalizado() {
    const nombre = nombrePers.trim();
    const precio = Number(precioPers);
    if (!nombre) {
      setErrorPers('Escribe el nombre del producto.');
      return;
    }
    if (!precioPers.trim() || !Number.isFinite(precio) || precio < 0) {
      setErrorPers('El precio no es válido.');
      return;
    }
    setErrorPers(null);
    setErrorGeneral(null);
    setItems((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        variante_id: null,
        producto_nombre: nombre,
        variante_nombre: '',
        cantidad: 1,
        precio_unitario: precio,
      },
    ]);
    setNombrePers('');
    setPrecioPers('');
  }

  function fijarPrecio(id: string, precio: number) {
    if (!Number.isFinite(precio) || precio < 0) return;
    setItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, precio_unitario: precio } : i)),
    );
  }

  function cerrar() {
    if (sucio) setConfirmarDescarte(true);
    else onCerrar();
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setErrorGeneral(null);
    if (items.length === 0) {
      setErrorGeneral('El pedido no puede quedar sin productos.');
      return;
    }
    if (metodo === 'mixto' && !partesMixto(total, efectivoMixto).valido) {
      setErrorGeneral('En el pago mixto, el efectivo debe ser mayor que 0 y menor que el total.');
      return;
    }
    setGuardando(true);
    try {
      const res = await adminFetch(`/admin/pedidos/${pedido.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          metodo_pago: metodo,
          pago_efectivo: metodo === 'mixto' && efectivoMixto ? partesMixto(total, efectivoMixto).efectivo : undefined,
          items: items.map((i) =>
            i.variante_id
              ? {
                  variante_id: i.variante_id,
                  cantidad: i.cantidad,
                  precio_unitario: i.precio_unitario,
                }
              : {
                  nombre_personalizado: i.producto_nombre,
                  cantidad: i.cantidad,
                  precio_unitario: i.precio_unitario,
                },
          ),
        }),
      });
      if (!res.ok) {
        setErrorGeneral(
          await leerErrorApi(
            res,
            'No se pudo guardar el pedido. Inténtalo de nuevo.',
          ),
        );
        return;
      }
      onGuardado((await res.json()) as PedidoAdmin);
    } catch {
      setErrorGeneral('Sin conexión con el servidor. Inténtalo de nuevo.');
    } finally {
      setGuardando(false);
    }
  }

  return (
    <>
      <ModalBase
        titulo={`Editar pedido #${pedido.id.slice(0, 8)}`}
        subtitulo={`${nombreDelCliente(pedido.cliente)} · ${FECHA.format(new Date(pedido.created_at))}`}
        ancho="lg"
        cerrarConFondo={false}
        enfocarPrimerCampo={false}
        bloqueado={guardando}
        onCerrar={cerrar}
        pie={
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="flex items-baseline justify-between gap-3 sm:block">
              <span className="text-nota font-semibold text-tinta-2">
                Total
              </span>
              <span className="text-titulo-hoja tabular-nums text-acento-tinta sm:ml-3">
                {formatPrecio(total)}
              </span>
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={cerrar}
                disabled={guardando}
                className="presionable h-11 flex-1 rounded-control text-apoyo font-semibold text-tinta disabled:opacity-50 sm:flex-none sm:px-5 bg-relleno"
              >
                Cancelar
              </button>
              <button
                type="submit"
                form={idForm}
                disabled={guardando || !sucio}
                className="bg-accion presionable h-11 flex-1 rounded-control px-5 text-apoyo font-semibold text-sobre-accion disabled:opacity-50 disabled:shadow-none sm:flex-none"
              >
                {guardando ? 'Guardando…' : 'Guardar pedido'}
              </button>
            </div>
          </div>
        }
      >
        <form id={idForm} onSubmit={guardar} noValidate className="space-y-6">
          <Seccion titulo={`Productos del pedido (${items.length})`}>
            {items.length === 0 ? (
              <p className="rounded-control bg-relleno px-3 py-4 text-apoyo text-tinta-2">
                No quedan productos. Agrega al menos uno desde el catálogo.
              </p>
            ) : (
              <ul className="space-y-2">
                {items.map((i) => (
                  <li
                    key={i.id}
                    className="animate-pop-in rounded-tarjeta p-3 bg-superficie"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <p className="min-w-0 text-apoyo font-semibold [overflow-wrap:anywhere] text-tinta">
                        {etiquetaItem(i)}
                        {!i.variante_id && (
                          <span className="ml-2 rounded-full bg-relleno px-2 py-0.5 text-nota font-semibold text-tinta-2">
                            Personalizado
                          </span>
                        )}
                      </p>
                      <button
                        type="button"
                        onClick={() => cambiarCantidad(i.id, 0)}
                        className="presionable -mt-1 -mr-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-control text-tinta-2 hover:bg-peligro-suave hover:text-peligro"
                      >
                        <svg
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-12M9 7V4h6v3" />
                        </svg>
                        <span className="sr-only">
                          Quitar {etiquetaItem(i)}
                        </span>
                      </button>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3">
                      <div
                        role="group"
                        aria-label={`Cantidad de ${etiquetaItem(i)}`}
                        className="flex items-center gap-2"
                      >
                        <button
                          type="button"
                          onClick={() => cambiarCantidad(i.id, i.cantidad - 1)}
                          className={PASO}
                        >
                          −<span className="sr-only">Restar uno</span>
                        </button>
                        <span
                          aria-live="polite"
                          className="w-8 text-center text-apoyo font-bold tabular-nums text-tinta"
                        >
                          {i.cantidad}
                        </span>
                        <button
                          type="button"
                          onClick={() => cambiarCantidad(i.id, i.cantidad + 1)}
                          className={PASO}
                        >
                          +<span className="sr-only">Sumar uno</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-3">
                        {editandoPrecioId === i.id ? (
                          <input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            autoFocus
                            defaultValue={i.precio_unitario}
                            aria-label={`Precio unitario de ${etiquetaItem(i)}`}
                            onBlur={(e) => {
                              fijarPrecio(i.id, Number(e.target.value));
                              setEditandoPrecioId(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                e.currentTarget.blur();
                              }
                              if (e.key === 'Escape') {
                                e.stopPropagation();
                                // Se restaura el valor para que el blur al cerrar no lo confirme.
                                e.currentTarget.value = String(
                                  i.precio_unitario,
                                );
                                setEditandoPrecioId(null);
                              }
                            }}
                            className="h-9 w-28 rounded-control border border-acento-tinta bg-superficie px-2.5 text-right text-base text-tinta outline-none ring-2 ring-acento-tinta sm:text-apoyo"
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() => setEditandoPrecioId(i.id)}
                            className="inline-flex h-11 items-center gap-1.5 rounded-control px-2 text-nota text-tinta-2 tabular-nums hover:bg-relleno hover:text-tinta"
                          >
                            {formatPrecio(i.precio_unitario)} c/u
                            <svg
                              width="12"
                              height="12"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              aria-hidden="true"
                            >
                              <path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" />
                            </svg>
                            <span className="sr-only">
                              Editar precio unitario
                            </span>
                          </button>
                        )}
                        <span className="min-w-20 text-right text-apoyo font-bold tabular-nums text-tinta">
                          {formatPrecio(i.precio_unitario * i.cantidad)}
                        </span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Seccion>

          <Seccion titulo="Agregar del catálogo">
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.preventDefault();
              }}
              placeholder="Buscar producto…"
              aria-label="Buscar producto del catálogo"
              autoComplete="off"
              className={`${claseCampo(false)} mt-0!`}
            />
            <div
              role="group"
              aria-label="Categorías"
              className="mt-2.5 flex flex-wrap gap-1.5"
            >
              {categorias.map((cat) => {
                const activa = categoriaId === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    aria-pressed={activa}
                    onClick={() => setCategoriaId(activa ? null : cat.id)}
                    className={`presionable h-11 rounded-full border px-3.5 text-nota font-semibold transition-colors ${
                      activa
                        ? 'border-acento-tinta bg-acento-suave text-acento-tinta'
                        : 'border-linea-control text-tinta-2 hover:border-linea-control'
                    }`}
                  >
                    {cat.nombre}
                  </button>
                );
              })}
            </div>

            {disponibles === null ? (
              <p className="mt-3 text-apoyo text-tinta-2">
                Busca un producto o elige una categoría para ver las opciones.
              </p>
            ) : disponibles.length === 0 ? (
              <p className="mt-3 text-apoyo text-tinta-2">
                Ningún producto coincide.
              </p>
            ) : (
              <ul className="mt-3 max-h-64 space-y-3 overflow-y-auto rounded-tarjeta p-3 bg-superficie">
                {disponibles.map((p) => (
                  <li key={p.id}>
                    <p className="text-apoyo font-semibold text-tinta">
                      {p.nombre}
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {p.variantes.map((v) => (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => agregar(p, v)}
                          className="presionable inline-flex h-11 items-center gap-1.5 rounded-full bg-acento-suave px-3 text-nota font-semibold text-tinta transition-colors hover:bg-acento-suave"
                        >
                          <span
                            aria-hidden="true"
                            className="text-acento-tinta"
                          >
                            +
                          </span>
                          {v.nombre}
                          <span className="tabular-nums text-tinta-2">
                            {formatPrecio(v.precio_oferta ?? v.precio)}
                          </span>
                          <span className="sr-only">
                            Agregar {p.nombre} {v.nombre}
                          </span>
                        </button>
                      ))}
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <details className="mt-4 rounded-tarjeta bg-superficie">
              <summary
                className="cursor-pointer rounded-tarjeta px-3.5 py-3 text-apoyo font-semibold text-tinta select-none"
              >
                Producto personalizado
                <span className="ml-2 text-nota font-normal text-tinta-2">
                  bordes, adicionales o algo fuera del catálogo
                </span>
              </summary>
              <div className="space-y-2 px-3.5 pb-3.5">
                <div className="grid gap-2 sm:grid-cols-[1fr_9rem_auto]">
                  <input
                    value={nombrePers}
                    onChange={(e) => setNombrePers(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        agregarPersonalizado();
                      }
                    }}
                    placeholder="Ej. Borde de queso"
                    aria-label="Nombre del producto personalizado"
                    className={`${claseCampo(false)} mt-0!`}
                  />
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    step={500}
                    value={precioPers}
                    onChange={(e) => setPrecioPers(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        agregarPersonalizado();
                      }
                    }}
                    placeholder="Precio"
                    aria-label="Precio del producto personalizado"
                    className={`${claseCampo(false)} mt-0!`}
                  />
                  <button
                    type="button"
                    onClick={agregarPersonalizado}
                    className="bg-accion presionable h-11 rounded-control px-4 text-apoyo font-semibold text-sobre-accion"
                  >
                    Agregar
                  </button>
                </div>
                {errorPers && (
                  <p
                    role="alert"
                    className="text-nota font-medium text-peligro"
                  >
                    {errorPers}
                  </p>
                )}
              </div>
            </details>
          </Seccion>

          <Seccion titulo="Método de pago">
            <fieldset>
              <legend className="sr-only">Método de pago</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {METODOS.map((m) => (
                  <label key={m.valor} className="relative block">
                    <input
                      type="radio"
                      name={`${uid}-pago`}
                      value={m.valor}
                      checked={metodo === m.valor}
                      onChange={() => setMetodo(m.valor)}
                      className="peer sr-only"
                    />
                    <span className="flex h-11 cursor-pointer items-center justify-center rounded-control text-apoyo font-semibold text-tinta transition peer-checked:border-acento-tinta peer-checked:bg-acento-suave peer-checked:text-acento-tinta peer-focus-visible:ring-2 bg-relleno">
                      {m.texto}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
            {metodo === 'mixto' && (
              <div className="mt-3">
                <CampoEfectivoMixto total={total} valor={efectivoMixto} onCambio={setEfectivoMixto} />
              </div>
            )}
          </Seccion>

          <Seccion titulo="Resumen">
            <dl className="space-y-1.5 rounded-tarjeta bg-fondo p-3.5 text-apoyo">
              <div className="flex justify-between gap-3">
                <dt className="text-tinta-2">Productos</dt>
                <dd className="font-semibold tabular-nums text-tinta">
                  {formatPrecio(subtotal)}
                </dd>
              </div>
              {pedido.costo_domicilio > 0 && (
                <div className="flex justify-between gap-3">
                  <dt className="text-tinta-2">
                    Domicilio
                  </dt>
                  <dd className="font-semibold tabular-nums text-tinta">
                    {formatPrecio(pedido.costo_domicilio)}
                  </dd>
                </div>
              )}
              <div className="flex justify-between gap-3 border-t border-linea pt-1.5">
                <dt className="font-semibold text-tinta">
                  Total
                </dt>
                <dd className="font-bold tabular-nums text-acento-tinta">
                  {formatPrecio(total)}
                </dd>
              </div>
            </dl>
            <p className="mt-2 text-nota text-tinta-2">
              Al guardar se recalcula el total y el inventario se ajusta a los
              nuevos productos.
            </p>
          </Seccion>

          {errorGeneral && (
            <p
              role="alert"
              className="rounded-control border border-peligro bg-peligro-suave p-3 text-apoyo font-medium text-peligro"
            >
              {errorGeneral}
            </p>
          )}
        </form>
      </ModalBase>

      {confirmarDescarte && (
        <ModalConfirmar
          titulo="¿Descartar los cambios?"
          descripcion="Modificaste el pedido y todavía no lo guardaste."
          textoConfirmar="Descartar"
          textoCancelar="Seguir editando"
          peligro
          onConfirmar={onCerrar}
          onCancelar={() => setConfirmarDescarte(false)}
        />
      )}
    </>
  );
}
