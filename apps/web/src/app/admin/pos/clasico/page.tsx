'use client';

import CampoEfectivoMixto from '@/components/pedidos/CampoEfectivoMixto';
import { partesMixto } from '@/lib/pago-mixto';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { adminFetch } from '@/lib/admin-fetch';
import { formatPrecio, formatHora, formatFecha } from '@/lib/formato';
import CargandoSkeleton from '@/components/CargandoSkeleton';
import { leerErrorApi } from '@/lib/error-api';
import { NEGOCIO } from '@/lib/negocio';
import SelectorCampana, { camposCampana } from '@/components/pos/SelectorCampana';

type Variante = {
  id: string;
  nombre: string;
  precio: number;
  precio_oferta: number | null;
};

type Producto = {
  id: string;
  nombre: string;
  imagen_url: string | null;
  categoria_id: string;
  variantes: Variante[];
};

type Categoria = { id: string; nombre: string; orden: number };

type ItemVenta = {
  id: string;
  varianteId: string | null;
  nombrePersonalizado: string | null;
  productoNombre: string;
  varianteNombre: string;
  precio: number;
  cantidad: number;
};

type ClienteBusqueda = {
  id: string;
  nombre: string;
  apellido: string | null;
  telefono: string | null;
  direccion: string | null;
  correo: string | null;
  cedula: string | null;
};

type SaldoPuntos = {
  puntos: number;
  valorPuntoPesos: number;
  puntosMinimoCanje: number;
};

type Modalidad = 'local' | 'retiro' | 'domicilio';

// De dónde llegó la venta: en el local o el canal del que pidió. Por defecto
// "en el local", así la venta normal no suma ningún toque.
// 'whatsapp' es el número de WhatsApp Business del local; el bot es otro número.
type OrigenVenta =
  | 'mostrador'
  | 'whatsapp'
  | 'whatsapp_bot'
  | 'llamada'
  | 'messenger'
  | 'instagram';
const ORIGENES_VENTA: { valor: OrigenVenta; etiqueta: string }[] = [
  { valor: 'mostrador', etiqueta: 'En el local' },
  { valor: 'whatsapp', etiqueta: 'WhatsApp Business' },
  { valor: 'whatsapp_bot', etiqueta: 'Bot WhatsApp' },
  { valor: 'llamada', etiqueta: 'Llamada' },
  { valor: 'messenger', etiqueta: 'Messenger' },
  { valor: 'instagram', etiqueta: 'Instagram' },
];

type TurnoDto = {
  id: string;
  monto_inicial: number;
  abierto_en: string;
  estado: 'abierto' | 'cerrado';
};

type ResumenVentas = {
  total_efectivo: number;
  /** Falta en un API anterior al cambio. */
  pago_domiciliarios?: number;
  pago_domiciliarios_efectivo?: number;
  pago_domiciliarios_transferencia?: number;
  total_transferencia: number;
  total_tarjeta: number;
  total_ventas: number;
  cantidad_ventas: number;
};

type TurnoCerrado = {
  resumen: ResumenVentas;
  monto_esperado_efectivo: number;
  diferencia_caja: number | null;
};

function IconMesa() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 8h18M5 8v13M19 8v13" />
      <path d="M9 3v3M15 3v3M7 3h10" />
    </svg>
  );
}

function IconLlevar() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 8V6a3 3 0 0 1 6 0v2" />
      <path d="M4 8h10l1 12H3L4 8Z" />
    </svg>
  );
}

function IconDomicilio() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 8 12 3 3 8l9 5 9-5Z" />
      <path d="M3 8v8l9 5 9-5V8" />
      <path d="M12 13v8" />
    </svg>
  );
}

function IconEfectivo() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="6" width="20" height="12" rx="2" />
      <circle cx="12" cy="12" r="3" />
      <path d="M6 9v.01M18 15v.01" />
    </svg>
  );
}

function IconTransferencia() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 4v6h6" />
      <path d="M20 20v-6h-6" />
      <path d="M4.5 15a8 8 0 0 0 14.5 3.4M19.5 9A8 8 0 0 0 5 5.6" />
    </svg>
  );
}

function IconTarjeta() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <path d="M2 10h20" />
      <path d="M6 15h4" />
    </svg>
  );
}

function IconPlato() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="4.5" />
    </svg>
  );
}

const ETIQUETA =
  'text-nota font-semibold text-tinta-2';
const INPUT_BASE =
  'mt-1.5 w-full rounded-control bg-superficie px-3 text-base ring-1 ring-linea-control ring-inset sm:text-apoyo text-tinta transition-colors placeholder:text-tinta-2';
const INPUT = `${INPUT_BASE} h-11`;
const PANEL =
  'rounded-tarjeta bg-superficie';
const BOTON_PRINCIPAL =
  'bg-accion presionable flex h-12 w-full items-center justify-center gap-2 rounded-control text-apoyo font-semibold text-sobre-accion disabled:opacity-50';
const BOTON_SECUNDARIO =
  'presionable inline-flex h-11 items-center rounded-control bg-relleno px-4 text-apoyo font-semibold';

/** Label con su input adentro: la asociación es implícita, sin ids. */
function Campo({
  etiqueta,
  children,
  className = '',
}: {
  etiqueta: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className={ETIQUETA}>{etiqueta}</span>
      {children}
    </label>
  );
}

function OpcionBoton({
  selected,
  onClick,
  icon,
  label,
}: {
  selected: boolean;
  onClick: () => void;
  icon: ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`presionable flex flex-1 flex-col items-center gap-1.5 rounded-control border px-2 py-3 text-center transition-colors ${
        selected
          ? 'border-acento-tinta bg-acento-suave text-acento-tinta'
          : 'border-linea bg-superficie text-tinta-2 hover:border-linea-control'
      }`}
    >
      {icon}
      <span className="text-nota font-semibold">{label}</span>
    </button>
  );
}

function ProductoCard({
  producto,
  enVenta,
  onAgregar,
}: {
  producto: Producto;
  enVenta: number;
  onAgregar: (variante: Variante) => void;
}) {
  const unaVariante = producto.variantes.length === 1;
  const [imagenRota, setImagenRota] = useState(false);

  return (
    <article className="group flex flex-col rounded-tarjeta bg-superficie p-2">
      <div className="relative h-28 shrink-0 overflow-hidden rounded-tarjeta bg-relleno">
        {producto.imagen_url && !imagenRota ? (
          <Image
            src={producto.imagen_url}
            alt=""
            fill
            sizes="(min-width: 1024px) 220px, 45vw"
            className="object-cover"
            onError={() => setImagenRota(true)}
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-linea-control">
            <IconPlato />
          </div>
        )}
        {enVenta > 0 && (
          <span
            key={enVenta}
            className="animate-pop-in absolute top-2 right-2 flex h-7 min-w-7 items-center justify-center rounded-full bg-accion px-2 text-nota font-semibold text-sobre-accion tabular-nums"
          >
            {enVenta}
            <span className="sr-only"> en la venta</span>
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col px-1 pt-2.5 pb-0.5">
        <h3 className="line-clamp-2 text-apoyo leading-snug font-bold text-tinta">
          {producto.nombre}
        </h3>
        <ul className="mt-auto space-y-1.5 pt-2.5">
          {producto.variantes.map((v) => (
            <li key={v.id}>
              <button
                type="button"
                onClick={() => onAgregar(v)}
                aria-label={`Agregar ${producto.nombre}${unaVariante ? '' : ` ${v.nombre}`}`}
                className="presionable group/v flex w-full items-center justify-between gap-2 rounded-control py-1.5 pr-1.5 pl-2.5 text-left transition-colors hover:border-acento-tinta hover:bg-acento-suave bg-relleno"
              >
                <span className="min-w-0">
                  <span className="block truncate text-nota font-semibold text-tinta-2">
                    {unaVariante ? 'Agregar' : v.nombre}
                  </span>
                  <span className="block text-apoyo font-bold text-tinta tabular-nums">
                    {formatPrecio(v.precio_oferta ?? v.precio)}
                  </span>
                </span>
                <span
                  aria-hidden="true"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-control bg-acento-suave text-titular leading-none text-acento-tinta"
                >
                  +
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}

function PosInterno() {
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState<
    string | null
  >(null);
  const [items, setItems] = useState<ItemVenta[]>([]);
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [telefono, setTelefono] = useState('');
  const [correo, setCorreo] = useState('');
  const [cedula, setCedula] = useState('');
  const [busquedaCliente, setBusquedaCliente] = useState('');
  const [resultadosCliente, setResultadosCliente] = useState<
    ClienteBusqueda[]
  >([]);
  const [nombrePersonalizado, setNombrePersonalizado] = useState('');
  const [precioPersonalizado, setPrecioPersonalizado] = useState('');
  const [editandoPrecioId, setEditandoPrecioId] = useState<string | null>(
    null,
  );
  const [modalidad, setModalidad] = useState<Modalidad>('local');
  const [direccionEntrega, setDireccionEntrega] = useState('');
  const [costoDomicilio, setCostoDomicilio] = useState<number>(NEGOCIO.costoDomicilio);
  const [metodoPago, setMetodoPago] = useState<
    'efectivo' | 'transferencia' | 'tarjeta' | 'mixto'
  >('efectivo');
  const [efectivoMixto, setEfectivoMixto] = useState('');
  const [origen, setOrigen] = useState<OrigenVenta>('mostrador');
  // null = todavía no elegida: el selector sugiere una según el origen; '' = «Ninguna».
  const [campanaId, setCampanaId] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [saldoPuntos, setSaldoPuntos] = useState<SaldoPuntos | null>(null);
  const [usarPuntos, setUsarPuntos] = useState(false);

  const [turno, setTurno] = useState<TurnoDto | null>(null);
  const [resumenTurno, setResumenTurno] = useState<ResumenVentas | null>(null);
  const [diasTurnoAbierto, setDiasTurnoAbierto] = useState(0);
  const [cargandoTurno, setCargandoTurno] = useState(true);
  const [errorTurno, setErrorTurno] = useState<string | null>(null);
  const [montoInicial, setMontoInicial] = useState('');
  const [abriendoTurno, setAbriendoTurno] = useState(false);
  const [mostrarCierre, setMostrarCierre] = useState(false);
  const [montoContado, setMontoContado] = useState('');
  const [notasCierre, setNotasCierre] = useState('');
  const [cerrandoTurno, setCerrandoTurno] = useState(false);
  const [resultadoCierre, setResultadoCierre] = useState<TurnoCerrado | null>(
    null,
  );

  useEffect(() => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';
    Promise.all([
      fetch(`${apiUrl}/catalogo/categorias`).then((r) => r.json()),
      fetch(`${apiUrl}/catalogo/productos`).then((r) => r.json()),
    ])
      .then(([cats, prods]) => {
        setCategorias(cats);
        setProductos(prods);
        if (cats.length > 0) setCategoriaSeleccionada((prev) => prev ?? cats[0].id);
      })
      .catch(() => setError('No se pudo cargar el catálogo.'));
  }, []);

  async function cargarTurno() {
    const res = await adminFetch('/turnos/actual');
    if (res.ok) {
      const data = await res.json();
      setTurno(data.turno);
      setResumenTurno(data.resumen);
      setDiasTurnoAbierto(data.dias_abierto ?? 0);
    }
    setCargandoTurno(false);
  }

  useEffect(() => {
    cargarTurno();
  }, []);

  useEffect(() => {
    if (!busquedaCliente.trim()) {
      setResultadosCliente([]);
      return;
    }
    const timeout = setTimeout(async () => {
      const res = await adminFetch(
        `/admin/clientes?q=${encodeURIComponent(busquedaCliente)}`,
      );
      if (res.ok) setResultadosCliente(await res.json());
    }, 300);
    return () => clearTimeout(timeout);
  }, [busquedaCliente]);

  function seleccionarCliente(c: ClienteBusqueda) {
    setNombre(c.nombre);
    setApellido(c.apellido ?? '');
    setTelefono(c.telefono ?? '');
    setCorreo(c.correo ?? '');
    setCedula(c.cedula ?? '');
    setBusquedaCliente('');
    setResultadosCliente([]);
    if (c.telefono) void consultarSaldoPuntos(c.telefono);
  }

  async function consultarSaldoPuntos(tel: string) {
    if (!tel.trim()) {
      setSaldoPuntos(null);
      setUsarPuntos(false);
      return;
    }
    const res = await adminFetch(`/puntos/saldo?telefono=${encodeURIComponent(tel.trim())}`);
    if (!res.ok) return;
    const saldo: SaldoPuntos | null = await res.json();
    setSaldoPuntos(saldo);
    if (!saldo || saldo.puntos < saldo.puntosMinimoCanje) setUsarPuntos(false);
  }

  function agregarItem(producto: Producto, variante: Variante) {
    const precio = variante.precio_oferta ?? variante.precio;
    setItems((prev) => {
      const existente = prev.find((i) => i.varianteId === variante.id);
      if (existente) {
        return prev.map((i) =>
          i.varianteId === variante.id
            ? { ...i, cantidad: i.cantidad + 1 }
            : i,
        );
      }
      return [
        ...prev,
        {
          id: variante.id,
          varianteId: variante.id,
          nombrePersonalizado: null,
          productoNombre: producto.nombre,
          varianteNombre: variante.nombre,
          precio,
          cantidad: 1,
        },
      ];
    });
  }

  function agregarPersonalizado() {
    const nombre = nombrePersonalizado.trim();
    const precio = Number(precioPersonalizado);
    if (!nombre) {
      setError('Escribe el nombre del producto personalizado.');
      return;
    }
    if (!Number.isFinite(precio) || precio < 0) {
      setError('El precio del producto personalizado no es válido.');
      return;
    }
    setError(null);
    setItems((prev) => [
      ...prev,
      {
        id: `personalizado-${crypto.randomUUID()}`,
        varianteId: null,
        nombrePersonalizado: nombre,
        productoNombre: nombre,
        varianteNombre: '',
        precio,
        cantidad: 1,
      },
    ]);
    setNombrePersonalizado('');
    setPrecioPersonalizado('');
  }

  function actualizarCantidad(id: string, cantidad: number) {
    if (cantidad <= 0) {
      setItems((prev) => prev.filter((i) => i.id !== id));
      return;
    }
    setItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, cantidad } : i)),
    );
  }

  function editarPrecio(id: string, precio: number) {
    if (!Number.isFinite(precio) || precio < 0) return;
    setItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, precio } : i)),
    );
  }

  const totalItems = items.reduce((acc, i) => acc + i.precio * i.cantidad, 0);
  const total = totalItems + (modalidad === 'domicilio' ? costoDomicilio : 0);
  const puedeCanjear = saldoPuntos !== null && saldoPuntos.puntos >= saldoPuntos.puntosMinimoCanje;
  const canjePuntos =
    puedeCanjear && saldoPuntos
      ? Math.min(saldoPuntos.puntos, Math.floor(total / saldoPuntos.valorPuntoPesos))
      : 0;
  const descuentoPuntos = usarPuntos ? canjePuntos * (saldoPuntos?.valorPuntoPesos ?? 0) : 0;
  const totalConDescuento = total - descuentoPuntos;

  const productosDeCategoria = categoriaSeleccionada
    ? productos.filter((p) => p.categoria_id === categoriaSeleccionada)
    : [];

  async function abrirTurno(e: FormEvent) {
    e.preventDefault();
    setErrorTurno(null);
    const monto = Number(montoInicial);
    if (!Number.isFinite(monto) || monto < 0) {
      setErrorTurno('Ingresa un monto válido.');
      return;
    }
    setAbriendoTurno(true);
    try {
      const res = await adminFetch('/turnos', {
        method: 'POST',
        body: JSON.stringify({ monto_inicial: monto }),
      });
      if (!res.ok) {
        throw new Error(await leerErrorApi(res, 'No se pudo abrir el turno.'));
      }
      const data = await res.json();
      setTurno(data);
      setResumenTurno({
        total_efectivo: 0,
        total_transferencia: 0,
        total_tarjeta: 0,
        total_ventas: 0,
        cantidad_ventas: 0,
      });
      setMontoInicial('');
    } catch (err) {
      setErrorTurno(
        err instanceof Error ? err.message : 'No se pudo abrir el turno.',
      );
    } finally {
      setAbriendoTurno(false);
    }
  }

  async function abrirModalCierre() {
    setMostrarCierre(true);
    setResultadoCierre(null);
    setErrorTurno(null);
    await cargarTurno();
  }

  function cerrarModalCierre() {
    setMostrarCierre(false);
    setResultadoCierre(null);
    setMontoContado('');
    setNotasCierre('');
    setErrorTurno(null);
  }

  async function confirmarCierre(e: FormEvent) {
    e.preventDefault();
    setErrorTurno(null);
    const montoContadoNum = montoContado.trim()
      ? Number(montoContado)
      : undefined;
    if (
      montoContadoNum !== undefined &&
      (!Number.isFinite(montoContadoNum) || montoContadoNum < 0)
    ) {
      setErrorTurno('El monto contado no es válido.');
      return;
    }
    setCerrandoTurno(true);
    try {
      const res = await adminFetch('/turnos/actual', {
        method: 'PATCH',
        body: JSON.stringify({
          estado: 'cerrado',
          monto_final_contado: montoContadoNum,
          notas_cierre: notasCierre.trim() || undefined,
        }),
      });
      if (!res.ok) {
        throw new Error(await leerErrorApi(res, 'No se pudo cerrar el turno.'));
      }
      const data = await res.json();
      setResultadoCierre(data);
      setTurno(null);
      setResumenTurno(null);
    } catch (err) {
      setErrorTurno(
        err instanceof Error ? err.message : 'No se pudo cerrar el turno.',
      );
    } finally {
      setCerrandoTurno(false);
    }
  }

  async function registrarVenta(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setMensaje(null);

    if (items.length === 0) {
      setError('Agrega al menos un producto.');
      return;
    }
    if (modalidad === 'domicilio' && !direccionEntrega.trim()) {
      setError('Falta la dirección de entrega.');
      return;
    }

    setEnviando(true);
    try {
      const res = await adminFetch('/admin/ventas', {
        method: 'POST',
        body: JSON.stringify({
          cliente: {
            nombre,
            apellido: apellido || undefined,
            telefono: telefono || undefined,
            correo: correo || undefined,
            cedula: cedula || undefined,
          },
          modalidad,
          direccion_entrega:
            modalidad === 'domicilio' ? direccionEntrega : undefined,
          costo_domicilio: modalidad === 'domicilio' ? costoDomicilio : undefined,
          metodo_pago: metodoPago,
          pago_efectivo: metodoPago === 'mixto' ? partesMixto(totalConDescuento, efectivoMixto).efectivo : undefined,
          origen,
          ...camposCampana(campanaId),
          items: items.map((i) =>
            i.varianteId
              ? {
                  variante_id: i.varianteId,
                  cantidad: i.cantidad,
                  precio_unitario: i.precio,
                }
              : {
                  nombre_personalizado: i.nombrePersonalizado,
                  cantidad: i.cantidad,
                  precio_unitario: i.precio,
                },
          ),
          usar_puntos: usarPuntos,
        }),
      });

      if (!res.ok) {
        throw new Error(
          await leerErrorApi(res, 'No se pudo registrar la venta.'),
        );
      }

      const venta = await res.json();
      setMensaje(
        `Venta registrada — total ${formatPrecio(venta.total)}.` +
          (venta.puntos_ganados > 0 ? ` Ganó ${venta.puntos_ganados} puntos.` : ''),
      );
      setItems([]);
      setNombre('');
      setApellido('');
      setTelefono('');
      setCorreo('');
      setCedula('');
      setNombrePersonalizado('');
      setPrecioPersonalizado('');
      setEditandoPrecioId(null);
      setModalidad('local');
      setDireccionEntrega('');
      setCostoDomicilio(NEGOCIO.costoDomicilio);
      setMetodoPago('efectivo');
      setOrigen('mostrador');
      setCampanaId(null);
      setSaldoPuntos(null);
      setUsarPuntos(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo registrar la venta.',
      );
    } finally {
      setEnviando(false);
    }
  }

  const unidades = items.reduce((acc, i) => acc + i.cantidad, 0);
  const cantidadPorProducto = new Map<string, number>();
  for (const i of items) {
    cantidadPorProducto.set(
      i.productoNombre,
      (cantidadPorProducto.get(i.productoNombre) ?? 0) + i.cantidad,
    );
  }

  // En móvil la venta queda debajo de todo el catálogo: la barra flotante
  // lleva hasta ella y se esconde cuando ya está en pantalla.
  const [ventaVisible, setVentaVisible] = useState(false);
  useEffect(() => {
    const el = document.getElementById('venta-actual');
    if (!el) return;
    const observador = new IntersectionObserver(
      ([entrada]) => setVentaVisible(entrada.isIntersecting),
      { threshold: 0.1 },
    );
    observador.observe(el);
    return () => observador.disconnect();
  }, [cargandoTurno]);

  if (cargandoTurno) {
    return (
      <div className="p-4 sm:p-6 lg:p-8">
        <CargandoSkeleton filas={10} />
      </div>
    );
  }

  return (
    <div className="p-4 pb-28 sm:p-6 sm:pb-28 lg:p-8">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-titulo-grande text-tinta">
            Punto de venta
          </h1>
          {turno && (
            <p
              className={`mt-2 inline-flex items-center gap-2 rounded-full px-3 py-1 text-nota font-semibold ${
                diasTurnoAbierto > 0
                  ? 'bg-aviso-suave text-aviso'
                  : 'bg-exito-suave text-exito'
              }`}
            >
              <span className="relative flex h-2 w-2">
                <span
                  className={`absolute inline-flex h-full w-full rounded-full opacity-60 motion-safe:animate-ping ${
                    diasTurnoAbierto > 0 ? 'bg-marca-sol' : 'bg-exito'
                  }`}
                />
                <span
                  className={`relative h-2 w-2 rounded-full ${
                    diasTurnoAbierto > 0 ? 'bg-aviso' : 'bg-exito'
                  }`}
                />
              </span>
              Turno abierto ·{' '}
              {diasTurnoAbierto > 0 && `${formatFecha(turno.abierto_en)}, `}
              {formatHora(turno.abierto_en)} · caja inicial{' '}
              {formatPrecio(turno.monto_inicial)}
            </p>
          )}
          {turno && diasTurnoAbierto > 0 && (
            <p
              role="alert"
              className="mt-2 max-w-xl text-apoyo font-medium text-aviso"
            >
              Este turno es de hace {diasTurnoAbierto}{' '}
              {diasTurnoAbierto === 1 ? 'día' : 'días'}. Ciérralo antes de
              vender para que el cierre no mezcle ventas de otras jornadas.
            </p>
          )}
        </div>
        <div className="flex gap-2">
          <Link
            href="/admin/pedidos"
            className={`${BOTON_SECUNDARIO}`}
          >
            Ver pedidos
          </Link>
          {turno && (
            <button
              type="button"
              onClick={abrirModalCierre}
              className={`${BOTON_SECUNDARIO} text-peligro`}
            >
              Cerrar turno
            </button>
          )}
        </div>
      </header>

      <div className="mt-6 grid gap-6 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-start lg:gap-8">
        <section aria-labelledby="pos-productos">
          <div className="flex items-baseline justify-between gap-2">
            <h2
              id="pos-productos"
              className="text-titular text-tinta"
            >
              Productos
            </h2>
            <p className={ETIQUETA}>Toca un tamaño para agregarlo</p>
          </div>

          {categorias.length > 0 && (
            <div className="-mx-1 mt-3 flex gap-2 overflow-x-auto px-1 pb-1">
              {categorias.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoriaSeleccionada(cat.id)}
                  aria-pressed={categoriaSeleccionada === cat.id}
                  className={`presionable shrink-0 rounded-full px-4 py-2 text-apoyo font-semibold whitespace-nowrap transition-colors ${
                    categoriaSeleccionada === cat.id
                      ? 'bg-accion text-sobre-accion'
                      : 'border border-linea bg-superficie text-tinta-2 hover:border-linea-control'
                  }`}
                >
                  {cat.nombre}
                </button>
              ))}
            </div>
          )}

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
            {productosDeCategoria.map((producto) => (
              <ProductoCard
                key={producto.id}
                producto={producto}
                enVenta={cantidadPorProducto.get(producto.nombre) ?? 0}
                onAgregar={(v) => agregarItem(producto, v)}
              />
            ))}
          </div>
          {categoriaSeleccionada && productosDeCategoria.length === 0 && (
            <p className="mt-4 text-apoyo text-tinta-2">
              No hay productos en esta categoría.
            </p>
          )}

          <div className="mt-4 rounded-tarjeta border border-dashed border-linea-control p-4">
            <p className="text-apoyo font-bold text-tinta">
              Producto personalizado
            </p>
            <p className="mt-0.5 text-nota text-tinta-2">
              Para bordes, adicionales o algo que no esté en el catálogo.
            </p>
            <div className="mt-3 flex flex-wrap items-end gap-2">
              <Campo etiqueta="Nombre" className="min-w-40 flex-1">
                <input
                  value={nombrePersonalizado}
                  onChange={(e) => setNombrePersonalizado(e.target.value)}
                  placeholder="Ej: Borde de queso"
                  className={INPUT}
                />
              </Campo>
              <Campo etiqueta="Precio" className="w-32">
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={precioPersonalizado}
                  onChange={(e) => setPrecioPersonalizado(e.target.value)}
                  placeholder="0"
                  className={INPUT}
                />
              </Campo>
              <button
                type="button"
                onClick={agregarPersonalizado}
                className="bg-accion presionable h-11 shrink-0 rounded-control px-4 text-apoyo font-semibold text-sobre-accion"
              >
                Agregar
              </button>
            </div>
          </div>
        </section>

        <section
          id="venta-actual"
          aria-labelledby="pos-venta"
          className={`${PANEL} scroll-mt-24 p-4 sm:p-5 lg:sticky lg:top-6`}
        >
          <div className="flex items-center justify-between gap-2">
            <h2
              id="pos-venta"
              className="text-titular text-tinta"
            >
              Venta actual
            </h2>
            {unidades > 0 && (
              <span className="rounded-full bg-relleno px-2.5 py-1 text-nota font-semibold text-tinta-2 tabular-nums">
                {unidades} {unidades === 1 ? 'producto' : 'productos'}
              </span>
            )}
          </div>

          {items.length === 0 ? (
            <div className="mt-3 flex flex-col items-center rounded-tarjeta border-dashed px-4 py-8 text-center bg-superficie">
              <span className="text-linea-control">
                <IconPlato />
              </span>
              <p className="mt-2 text-apoyo text-tinta-2">
                Todavía no agregaste productos.
              </p>
            </div>
          ) : (
            <ul className="mt-3 space-y-2">
              {items.map((i) => (
                <li
                  key={i.id}
                  className="rounded-tarjeta bg-fondo p-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-apoyo font-semibold text-tinta">
                        {i.productoNombre}
                      </p>
                      {i.varianteNombre && (
                        <p className="truncate text-nota font-semibold text-tinta-2">
                          {i.varianteNombre}
                        </p>
                      )}
                    </div>
                    {editandoPrecioId === i.id ? (
                      <input
                        type="number"
                        min={0}
                        autoFocus
                        aria-label={`Precio unitario de ${i.productoNombre}`}
                        defaultValue={i.precio}
                        onBlur={(e) => {
                          editarPrecio(i.id, Number(e.target.value));
                          setEditandoPrecioId(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') e.currentTarget.blur();
                        }}
                        className="h-8 w-24 rounded-control border border-acento-tinta bg-superficie px-2 text-right text-apoyo font-bold tabular-nums"
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setEditandoPrecioId(i.id)}
                        title="Editar precio unitario"
                        className="shrink-0 rounded-md text-apoyo font-bold text-tinta tabular-nums underline decoration-tinta-2 decoration-dotted underline-offset-4"
                      >
                        {formatPrecio(i.precio * i.cantidad)}
                      </button>
                    )}
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="text-nota text-tinta-2 tabular-nums">
                      {formatPrecio(i.precio)} c/u
                    </span>
                    <div className="flex items-center rounded-full bg-superficie">
                      <button
                        type="button"
                        onClick={() => actualizarCantidad(i.id, i.cantidad - 1)}
                        aria-label={`Quitar uno de ${i.productoNombre}`}
                        className="presionable flex h-11 w-11 items-center justify-center rounded-full text-base text-tinta-2 hover:text-acento-tinta"
                      >
                        −
                      </button>
                      <span className="w-6 text-center text-apoyo font-bold tabular-nums">
                        {i.cantidad}
                      </span>
                      <button
                        type="button"
                        onClick={() => actualizarCantidad(i.id, i.cantidad + 1)}
                        aria-label={`Agregar uno de ${i.productoNombre}`}
                        className="presionable flex h-11 w-11 items-center justify-center rounded-full text-base text-tinta-2 hover:text-acento-tinta"
                      >
                        +
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-4 space-y-1 border-t border-linea pt-3">
            {modalidad === 'domicilio' && (
              <>
                <div className="flex justify-between text-apoyo text-tinta-2 tabular-nums">
                  <span>Subtotal</span>
                  <span>{formatPrecio(totalItems)}</span>
                </div>
                <div className="flex justify-between text-apoyo text-tinta-2 tabular-nums">
                  <span>Domicilio</span>
                  <span>{formatPrecio(costoDomicilio)}</span>
                </div>
              </>
            )}
            {descuentoPuntos > 0 && (
              <div className="flex justify-between text-apoyo text-exito tabular-nums">
                <span>Descuento · {canjePuntos} puntos</span>
                <span>-{formatPrecio(descuentoPuntos)}</span>
              </div>
            )}
            <div className="flex items-baseline justify-between gap-3 pt-1">
              <span className={ETIQUETA}>Total</span>
              <span className="text-titulo-grande text-tinta tabular-nums">
                {formatPrecio(totalConDescuento)}
              </span>
            </div>
          </div>

          <form onSubmit={registrarVenta} className="mt-5 space-y-4">
            <fieldset className="space-y-3">
              <legend className="text-apoyo font-bold text-tinta">
                Cliente
              </legend>
              <div className="relative">
                <Campo etiqueta="Buscar cliente existente">
                  <input
                    value={busquedaCliente}
                    onChange={(e) => setBusquedaCliente(e.target.value)}
                    placeholder="Nombre o teléfono…"
                    className={INPUT}
                  />
                </Campo>
                {resultadosCliente.length > 0 && (
                  <ul className="animate-desplegar absolute z-10 mt-1 max-h-64 w-full overflow-y-auto rounded-control p-1 shadow-flota bg-superficie">
                    {resultadosCliente.map((c) => (
                      <li key={c.id}>
                        <button
                          type="button"
                          onClick={() => seleccionarCliente(c)}
                          className="flex w-full items-baseline justify-between gap-3 rounded-control px-3 py-2 text-left text-apoyo outline-none hover:bg-relleno focus-visible:bg-relleno"
                        >
                          <span className="truncate font-semibold text-tinta">
                            {c.nombre} {c.apellido ?? ''}
                          </span>
                          {c.telefono && (
                            <span className="shrink-0 text-nota text-tinta-2 tabular-nums">
                              {c.telefono}
                            </span>
                          )}
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Campo etiqueta="Nombre">
                  <input
                    required
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    className={INPUT}
                  />
                </Campo>
                <Campo etiqueta="Apellido">
                  <input
                    value={apellido}
                    onChange={(e) => setApellido(e.target.value)}
                    className={INPUT}
                  />
                </Campo>
                <Campo etiqueta="Teléfono (opcional)">
                  <input
                    type="tel"
                    value={telefono}
                    onChange={(e) => setTelefono(e.target.value)}
                    onBlur={() => consultarSaldoPuntos(telefono)}
                    className={INPUT}
                  />
                </Campo>
                <Campo etiqueta="Correo (opcional)">
                  <input
                    type="email"
                    value={correo}
                    onChange={(e) => setCorreo(e.target.value)}
                    className={INPUT}
                  />
                </Campo>
                <Campo etiqueta="Cédula (opcional)" className="sm:col-span-2">
                  <input
                    value={cedula}
                    onChange={(e) => setCedula(e.target.value)}
                    className={INPUT}
                  />
                </Campo>
              </div>

              {puedeCanjear && (
                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-control border border-acento-tinta bg-acento-suave px-3 py-2.5">
                  <span className="text-apoyo text-tinta">
                    <span className="font-semibold">
                      {saldoPuntos?.puntos} puntos disponibles
                    </span>{' '}
                    · usar {canjePuntos} (
                    {formatPrecio(
                      canjePuntos * (saldoPuntos?.valorPuntoPesos ?? 0),
                    )}
                    )
                  </span>
                  <input
                    type="checkbox"
                    checked={usarPuntos}
                    onChange={(e) => setUsarPuntos(e.target.checked)}
                    className="h-5 w-5 shrink-0 accent-accion"
                  />
                </label>
              )}
            </fieldset>

            <fieldset>
              <legend className="text-apoyo font-bold text-tinta">
                Modalidad
              </legend>
              <div className="mt-2 flex gap-2">
                <OpcionBoton
                  selected={modalidad === 'local'}
                  onClick={() => setModalidad('local')}
                  icon={<IconMesa />}
                  label="Comer en el local"
                />
                <OpcionBoton
                  selected={modalidad === 'retiro'}
                  onClick={() => setModalidad('retiro')}
                  icon={<IconLlevar />}
                  label="Para llevar"
                />
                <OpcionBoton
                  selected={modalidad === 'domicilio'}
                  onClick={() => setModalidad('domicilio')}
                  icon={<IconDomicilio />}
                  label="A domicilio"
                />
              </div>

              {modalidad === 'domicilio' && (
                <div className="mt-3 grid gap-3 sm:grid-cols-[minmax(0,1fr)_9rem]">
                  <Campo etiqueta="Dirección de entrega">
                    <input
                      required
                      value={direccionEntrega}
                      onChange={(e) => setDireccionEntrega(e.target.value)}
                      className={INPUT}
                    />
                  </Campo>
                  <Campo etiqueta="Costo domicilio">
                    <input
                      required
                      type="number"
                      min={0}
                      step={500}
                      value={costoDomicilio}
                      onChange={(e) => setCostoDomicilio(Number(e.target.value))}
                      className={INPUT}
                    />
                  </Campo>
                </div>
              )}
            </fieldset>

            <fieldset>
              <legend className="text-apoyo font-bold text-tinta">
                Método de pago
              </legend>
              <div className="mt-2 flex gap-2">
                <OpcionBoton
                  selected={metodoPago === 'efectivo'}
                  onClick={() => setMetodoPago('efectivo')}
                  icon={<IconEfectivo />}
                  label="Efectivo"
                />
                <OpcionBoton
                  selected={metodoPago === 'transferencia'}
                  onClick={() => setMetodoPago('transferencia')}
                  icon={<IconTransferencia />}
                  label="Transferencia"
                />
                <OpcionBoton
                  selected={metodoPago === 'tarjeta'}
                  onClick={() => setMetodoPago('tarjeta')}
                  icon={<IconTarjeta />}
                  label="Tarjeta"
                />
                <OpcionBoton
                  selected={metodoPago === 'mixto'}
                  onClick={() => setMetodoPago('mixto')}
                  icon={<IconTransferencia />}
                  label="Mixto"
                />
              </div>
              {metodoPago === 'mixto' && (
                <div className="mt-3">
                  <CampoEfectivoMixto total={totalConDescuento} valor={efectivoMixto} onCambio={setEfectivoMixto} />
                </div>
              )}
            </fieldset>

            <fieldset>
              <legend className="text-apoyo font-bold text-tinta">
                ¿Cómo llegó el pedido?
              </legend>
              <div className="mt-2 flex flex-wrap gap-2">
                {ORIGENES_VENTA.map((o) => (
                  <button
                    key={o.valor}
                    type="button"
                    onClick={() => {
                      setOrigen(o.valor);
                      setCampanaId(null);
                    }}
                    aria-pressed={origen === o.valor}
                    className={`presionable min-h-11 rounded-full border px-4 text-nota font-semibold transition-colors ${
                      origen === o.valor
                        ? 'border-acento-tinta bg-acento-suave text-acento-tinta'
                        : 'border-linea bg-superficie text-tinta-2 hover:border-linea-control'
                    }`}
                  >
                    {o.etiqueta}
                  </button>
                ))}
              </div>
            </fieldset>

            <SelectorCampana
              valor={campanaId}
              origen={origen}
              onCambio={setCampanaId}
            />

            {error && (
              <p
                role="alert"
                className="rounded-control bg-peligro-suave px-3 py-2 text-apoyo text-peligro"
              >
                {error}
              </p>
            )}
            {mensaje && (
              <p
                role="status"
                className="rounded-control bg-exito-suave px-3 py-2 text-apoyo text-exito"
              >
                {mensaje}
              </p>
            )}

            <button type="submit" disabled={enviando} className={BOTON_PRINCIPAL}>
              {enviando ? 'Registrando…' : 'Registrar venta'}
            </button>
          </form>
        </section>
      </div>

      {items.length > 0 && !ventaVisible && (
        <a
          href="#venta-actual"
          className="bg-accion animate-fade-up fixed inset-x-4 bottom-4 z-30 flex h-14 items-center justify-between rounded-tarjeta px-4 text-sobre-accion shadow-flota lg:hidden"
        >
          <span className="flex items-center gap-2 text-apoyo font-bold">
            <span className="flex h-7 min-w-7 items-center justify-center rounded-full bg-white/20 px-2 tabular-nums">
              {unidades}
            </span>
            Ver venta
          </span>
          <span className="text-titular tabular-nums">
            {formatPrecio(totalConDescuento)}
          </span>
        </a>
      )}

      {!turno && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-velo p-4">
          <div className={`${PANEL} animate-fade-up w-full max-w-md p-6`}>
            <h2 className="text-titulo-hoja text-tinta">
              Abrir turno
            </h2>
            <p className="mt-1 text-apoyo text-tinta-2">
              Antes de usar el punto de venta, cuenta cuánto hay en caja para
              arrancar el turno.
            </p>
            <form onSubmit={abrirTurno} className="mt-5 space-y-4">
              <Campo etiqueta="Monto inicial en caja">
                <input
                  required
                  type="number"
                  min={0}
                  step={1000}
                  autoFocus
                  value={montoInicial}
                  onChange={(e) => setMontoInicial(e.target.value)}
                  className={INPUT}
                />
              </Campo>
              {errorTurno && (
                <p role="alert" className="text-apoyo text-peligro">
                  {errorTurno}
                </p>
              )}
              <button type="submit" disabled={abriendoTurno} className={BOTON_PRINCIPAL}>
                {abriendoTurno ? 'Abriendo…' : 'Abrir turno'}
              </button>
            </form>
          </div>
        </div>
      )}

      {mostrarCierre && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-velo p-4">
          <div className={`${PANEL} animate-fade-up w-full max-w-md p-6`}>
            {resultadoCierre ? (
              <>
                <h2 className="text-titulo-hoja text-tinta">
                  Turno cerrado
                </h2>
                <p className={`${ETIQUETA} mt-4`}>Total vendido</p>
                <p className="text-titulo-grande text-tinta tabular-nums">
                  {formatPrecio(resultadoCierre.resumen.total_ventas)}
                </p>
                <dl className="mt-4 space-y-2 rounded-tarjeta bg-fondo p-3 text-apoyo tabular-nums">
                  <div className="flex justify-between">
                    <dt className="text-tinta-2">Ventas en efectivo</dt>
                    <dd>{formatPrecio(resultadoCierre.resumen.total_efectivo)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-tinta-2">Ventas por transferencia</dt>
                    <dd>
                      {formatPrecio(resultadoCierre.resumen.total_transferencia)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-tinta-2">Ventas con tarjeta</dt>
                    <dd>{formatPrecio(resultadoCierre.resumen.total_tarjeta)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-tinta-2">Cantidad de ventas</dt>
                    <dd>{resultadoCierre.resumen.cantidad_ventas}</dd>
                  </div>
                  <div className="flex justify-between border-t border-linea pt-2 font-semibold">
                    <dt>Caja esperada</dt>
                    <dd>{formatPrecio(resultadoCierre.monto_esperado_efectivo)}</dd>
                  </div>
                  {resultadoCierre.diferencia_caja !== null && (
                    <div className="flex justify-between font-semibold">
                      <dt>Diferencia en caja</dt>
                      <dd
                        className={
                          resultadoCierre.diferencia_caja === 0
                            ? ''
                            : resultadoCierre.diferencia_caja > 0
                              ? 'text-exito'
                              : 'text-peligro'
                        }
                      >
                        {formatPrecio(resultadoCierre.diferencia_caja)}
                      </dd>
                    </div>
                  )}
                </dl>
                <button
                  type="button"
                  onClick={cerrarModalCierre}
                  className={`${BOTON_PRINCIPAL} mt-6`}
                >
                  Listo
                </button>
              </>
            ) : (
              <>
                <h2 className="text-titulo-hoja text-tinta">
                  Cerrar turno
                </h2>
                {turno && resumenTurno && (
                  <>
                    <p className={`${ETIQUETA} mt-4`}>Caja esperada</p>
                    <p className="text-titulo-grande text-tinta tabular-nums">
                      {formatPrecio(
                        turno.monto_inicial +
                          resumenTurno.total_efectivo -
                          (resumenTurno.pago_domiciliarios ?? 0),
                      )}
                    </p>
                    <dl className="mt-4 space-y-2 rounded-tarjeta bg-fondo p-3 text-apoyo tabular-nums">
                      <div className="flex justify-between">
                        <dt className="text-tinta-2">Caja inicial</dt>
                        <dd>{formatPrecio(turno.monto_inicial)}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-tinta-2">Ventas en efectivo</dt>
                        <dd>{formatPrecio(resumenTurno.total_efectivo)}</dd>
                      </div>
                      {!!resumenTurno.pago_domiciliarios_transferencia && (
                        <div className="flex justify-between">
                          <dt className="text-tinta-2">Pago a domiciliarios (pedidos por transferencia)</dt>
                          <dd>-{formatPrecio(resumenTurno.pago_domiciliarios_transferencia)}</dd>
                        </div>
                      )}
                      {!!resumenTurno.pago_domiciliarios_efectivo && (
                        <div className="flex justify-between">
                          <dt className="text-tinta-2">Pago a domiciliarios (pedidos en efectivo)</dt>
                          <dd>-{formatPrecio(resumenTurno.pago_domiciliarios_efectivo)}</dd>
                        </div>
                      )}
                      <div className="flex justify-between">
                        <dt className="text-tinta-2">Ventas por transferencia</dt>
                        <dd>{formatPrecio(resumenTurno.total_transferencia)}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-tinta-2">Ventas con tarjeta</dt>
                        <dd>{formatPrecio(resumenTurno.total_tarjeta)}</dd>
                      </div>
                      <div className="flex justify-between border-t border-linea pt-2 font-semibold">
                        <dt>Total vendido</dt>
                        <dd>{formatPrecio(resumenTurno.total_ventas)}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-tinta-2">Cantidad de ventas</dt>
                        <dd>{resumenTurno.cantidad_ventas}</dd>
                      </div>
                    </dl>
                  </>
                )}
                <form onSubmit={confirmarCierre} className="mt-5 space-y-4">
                  <Campo etiqueta="Monto contado en caja (opcional)">
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={montoContado}
                      onChange={(e) => setMontoContado(e.target.value)}
                      className={INPUT}
                    />
                  </Campo>
                  <Campo etiqueta="Notas (opcional)">
                    <textarea
                      value={notasCierre}
                      onChange={(e) => setNotasCierre(e.target.value)}
                      rows={2}
                      className={`${INPUT_BASE} py-2.5`}
                    />
                  </Campo>
                  {errorTurno && (
                    <p role="alert" className="text-apoyo text-peligro">
                      {errorTurno}
                    </p>
                  )}
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={cerrarModalCierre}
                      className="presionable h-12 flex-1 rounded-control text-apoyo font-semibold text-tinta bg-relleno"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={cerrandoTurno}
                      className="presionable h-12 flex-1 rounded-control bg-peligro text-apoyo font-bold text-superficie hover:bg-peligro disabled:opacity-50"
                    >
                      {cerrandoTurno ? 'Cerrando…' : 'Confirmar cierre'}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function PosPage() {
  return <PosInterno />;
}
