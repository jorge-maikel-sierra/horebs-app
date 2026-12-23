'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import type { Session } from '@supabase/supabase-js';
import { useCart } from '@/lib/cart-context';
import { formatPrecio } from '@/lib/formato';
import { supabase } from '@/lib/supabase';
import {
  trackBeginCheckout,
  trackErrorPedido,
  trackErrorValidacionCheckout,
  trackMetodoPagoElegido,
  trackModalidadElegida,
  trackPedidoEnviado,
  type CampoCheckout,
} from '@/lib/analytics';
import { leerAtribucion } from '@/lib/atribucion';
import { NEGOCIO } from '@/lib/negocio';
import AvisoHorario from '@/components/checkout/AvisoHorario';
import Aviso from '@/components/tienda/Aviso';
import BotonGoogle, { Separador } from '@/components/tienda/BotonGoogle';
import Campo from '@/components/tienda/Campo';
import FotoPerfil from '@/components/tienda/FotoPerfil';
import GrupoOpciones, { type Opcion } from '@/components/tienda/GrupoOpciones';
import Pagina from '@/components/tienda/Pagina';
import ResumenPedido from '@/components/tienda/ResumenPedido';
import Vacio from '@/components/tienda/Vacio';
import { BOTON_PRINCIPAL, BOTON_TEXTO, TARJETA } from '@/components/tienda/estilos';
import { Giro } from '@/components/ModalCargando';
import { datosDeUsuario } from '@/lib/usuario';
import { leerErrorApi } from '@/lib/error-api';
import { marcarCompraNueva } from '@/components/TrackPurchase';

type Modalidad = 'domicilio' | 'retiro';
type MetodoPago = 'efectivo' | 'transferencia' | 'tarjeta' | 'mixto';

// Los pedidos web con tarjeta no generan link de Bold (eso es del bot): el
// equipo cobra a mano, por eso no se promete un link.
const OPCIONES_PAGO: Opcion<MetodoPago>[] = [
  {
    valor: 'efectivo',
    nombre: 'Efectivo',
    icono: 'efectivo',
    detalle: 'Pagas al recibir. Si necesitas cambio, dinos en las notas con cuánto pagas.',
  },
  {
    valor: 'transferencia',
    nombre: 'Transferencia',
    icono: 'transferencia',
    detalle: `A ${NEGOCIO.transferencia.banco}, llave ${NEGOCIO.transferencia.llave}. Mandas el comprobante por WhatsApp.`,
  },
  {
    valor: 'mixto',
    nombre: 'Mitad y mitad',
    icono: 'transferencia',
    detalle: `La mitad en efectivo al recibir y la otra mitad por transferencia a ${NEGOCIO.transferencia.banco}, llave ${NEGOCIO.transferencia.llave}.`,
  },
  {
    valor: 'tarjeta',
    nombre: 'Tarjeta',
    icono: 'tarjeta',
    detalle: 'Te decimos cómo pagar cuando confirmes por WhatsApp.',
  },
];

/** Orden en pantalla: el primer campo con error es el que recibe el foco. */
const ORDEN_CAMPOS: CampoCheckout[] = ['nombre', 'apellido', 'telefono', 'correo', 'direccion'];

export default function CheckoutPage() {
  const { items, total, clear } = useCart();
  const router = useRouter();

  const [session, setSession] = useState<Session | null>(null);
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [telefono, setTelefono] = useState('');
  const [correo, setCorreo] = useState('');
  const [modalidad, setModalidad] = useState<Modalidad>('domicilio');
  const [direccion, setDireccion] = useState('');
  const [metodoPago, setMetodoPago] = useState<MetodoPago>('efectivo');
  const [notas, setNotas] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [errores, setErrores] = useState<Partial<Record<CampoCheckout, string>>>({});
  const errorApiRef = useRef<HTMLDivElement>(null);
  // Una sola clave por intento de checkout (no por click) — si el mismo
  // submit dispara dos requests (doble clic más rápido que el disabled del
  // botón, o un reintento de red), el backend descarta el segundo insert
  // en vez de crear un pedido duplicado.
  const [idempotencyKey] = useState(() => crypto.randomUUID());

  // Una sola vez por visita al checkout — sin este guard, cualquier
  // cambio de estado (ej. tipear el teléfono) volvería a disparar el
  // evento al re-renderizar.
  const beginCheckoutDisparado = useRef(false);
  useEffect(() => {
    if (items.length === 0 || beginCheckoutDisparado.current) return;
    beginCheckoutDisparado.current = true;
    trackBeginCheckout(items, total);
  }, [items, total]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: subscripcion } = supabase.auth.onAuthStateChange(
      (_event, nuevaSesion) => setSession(nuevaSesion),
    );
    return () => subscripcion.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!session) return;
    const datos = datosDeUsuario(session.user);
    setNombre(datos.nombre);
    setApellido(datos.apellido);
    setCorreo(datos.correo);
    if (datos.telefono) setTelefono(datos.telefono);
  }, [session]);

  if (items.length === 0) {
    return (
      <Pagina ancho="lectura">
        <Vacio
          icono="bolsa"
          titulo="Tu pedido está vacío"
          accion={
            <Link href="/catalogo" className={BOTON_PRINCIPAL}>
              Ver el menú
            </Link>
          }
        >
          Arranca por la firma de la casa, la Pizza Horebs Especial, o mira todo el menú.
        </Vacio>
      </Pagina>
    );
  }

  // El API suma el domicilio al pedido (costoDomicilioDeCheckout); el total
  // que ve el cliente lo suma también. NEGOCIO.costoDomicilio debe coincidir
  // con COSTO_DOMICILIO_DEFAULT del API.
  const domicilioIncluido = items.some((i) =>
    NEGOCIO.productosConDomicilioIncluido.includes(i.productoNombre),
  );
  const domicilio =
    modalidad === 'domicilio' && !domicilioIncluido ? NEGOCIO.costoDomicilio : 0;
  const totalAPagar = total + domicilio;

  async function enviarPedido(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    // Todos los errores a la vez, cada uno bajo su campo, y el foco al
    // primero: antes salía uno solo al pie del formulario.
    const nuevos: Partial<Record<CampoCheckout, string>> = {};
    if (!session && !nombre.trim()) nuevos.nombre = 'Escribe tu nombre.';
    if (!apellido.trim()) nuevos.apellido = 'Escribe tu apellido.';
    if (!telefono.trim()) nuevos.telefono = 'Escribe tu número de WhatsApp.';
    if (!session && !correo.trim()) nuevos.correo = 'Escribe tu correo.';
    if (modalidad === 'domicilio' && !direccion.trim()) nuevos.direccion = 'Escribe a dónde llevamos el pedido.';
    setErrores(nuevos);
    const primero = ORDEN_CAMPOS.find((c) => nuevos[c]);
    if (primero) {
      trackErrorValidacionCheckout(primero);
      const campo = document.getElementById(`checkout-${primero}`);
      campo?.focus();
      campo?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }

    trackPedidoEnviado({
      metodoPago,
      modalidad,
      value: total,
      items: items.reduce((n, i) => n + i.cantidad, 0),
      usaPuntos: false,
      conSesion: Boolean(session),
    });
    setEnviando(true);
    let status: number | null = null;
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';
      const res = await fetch(`${apiUrl}/pedidos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cliente: { nombre, apellido, telefono, correo, direccion: direccion || undefined },
          modalidad,
          direccion_entrega: modalidad === 'domicilio' ? direccion : undefined,
          metodo_pago: metodoPago,
          notas: notas || undefined,
          items: items.map((i) => ({
            variante_id: i.varianteId,
            cantidad: i.cantidad,
          })),
          idempotency_key: idempotencyKey,
          atribucion: leerAtribucion(),
        }),
      });

      if (!res.ok) {
        status = res.status;
        throw new Error(await leerErrorApi(res, 'No se pudo crear el pedido.'));
      }

      const pedido = await res.json();
      // Fire-and-forget: si vino logueado, guarda/actualiza el teléfono
      // en el perfil para que el próximo checkout ya no lo pida (o lo
      // traiga corregido si lo cambió en este pedido).
      if (session) {
        supabase.auth
          .updateUser({ data: { telefono: telefono.trim() } })
          .catch(() => {
            // Silencioso a propósito — el pedido ya se creó, esto es solo
            // para no volver a pedir el teléfono la próxima vez.
          });
      }
      clear();
      marcarCompraNueva(pedido.id);
      router.push(`/pedido/${pedido.id}`);
    } catch (err) {
      const mensaje = err instanceof Error ? err.message : 'No se pudo crear el pedido.';
      trackErrorPedido(status, mensaje);
      setError(mensaje);
      setEnviando(false);
      // El aviso queda junto al botón; el foco va a él para que se lea.
      requestAnimationFrame(() => errorApiRef.current?.focus());
    }
  }

  /** Cambia un campo y borra su error en cuanto se corrige. */
  function cambiar(campo: CampoCheckout, setter: (v: string) => void) {
    return (v: string) => {
      setter(v);
      if (errores[campo]) setErrores((e) => ({ ...e, [campo]: undefined }));
    };
  }

  const opcionesModalidad: Opcion<Modalidad>[] = [
    {
      valor: 'domicilio',
      nombre: 'Domicilio',
      icono: 'moto',
      detalle: `${
        domicilioIncluido ? 'Incluido en el precio' : formatPrecio(NEGOCIO.costoDomicilio)
      }, a ${NEGOCIO.coberturaDomicilio}`,
    },
    {
      valor: 'retiro',
      nombre: 'Lo recojo en el local',
      icono: 'tienda',
      detalle: NEGOCIO.direccion,
    },
  ];

  const campoApellido = (
    <Campo
      id="checkout-apellido"
      etiqueta="Apellido"
      autoComplete="family-name"
      value={apellido}
      onChange={cambiar('apellido', setApellido)}
      error={errores.apellido}
    />
  );

  return (
    <Pagina>
      <h1 className="text-titulo-grande">Confirma tu pedido</h1>

      {/* Escritorio: formulario a la izquierda y el resumen fijo a la derecha.
          Teléfono: el resumen arriba, para saber qué se está pidiendo. */}
      <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
        <aside className="lg:sticky lg:top-24 lg:order-2">
          <ResumenPedido
            lineas={items.map((i) => ({
              id: i.varianteId,
              nombre: i.productoNombre,
              detalle: i.varianteNombre,
              cantidad: i.cantidad,
              subtotal: i.precio * i.cantidad,
            }))}
            domicilio={domicilio}
            total={totalAPagar}
            accion={
              <Link href="/carrito" className={`${BOTON_TEXTO} -mr-3`}>
                Editar
              </Link>
            }
          />
        </aside>

        <div className="min-w-0 space-y-6">
          <AvisoHorario />

          {session ? (
            <div data-ph-mask className={`${TARJETA} flex items-center gap-3 p-3`}>
              <FotoPerfil
                foto={datosDeUsuario(session.user).foto}
                nombre={nombre}
                correo={correo}
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-titular">
                  {nombre ? `${nombre} ${apellido}`.trim() : correo}
                </p>
                <p className="truncate text-nota text-tinta-2">{correo}</p>
              </div>
              <button type="button" onClick={() => supabase.auth.signOut()} className={BOTON_TEXTO}>
                No soy yo
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <BotonGoogle volverA="/checkout" />
              <p className="text-center text-nota text-tinta-2">
                Llenamos tus datos por ti y la próxima vez no los vuelves a escribir.
              </p>
              <Separador>o escribe tus datos</Separador>
            </div>
          )}

          <form onSubmit={enviarPedido} noValidate className="space-y-8">
            <fieldset className="space-y-4">
              <legend className="sr-only">Tus datos</legend>
              {!session && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Campo
                    id="checkout-nombre"
                    etiqueta="Nombre"
                    autoComplete="given-name"
                    value={nombre}
                    onChange={cambiar('nombre', setNombre)}
                    error={errores.nombre}
                  />
                  {campoApellido}
                </div>
              )}
              {session && !apellido.trim() && campoApellido}
              <Campo
                id="checkout-telefono"
                etiqueta="WhatsApp"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                value={telefono}
                onChange={cambiar('telefono', setTelefono)}
                error={errores.telefono}
                pista="Por aquí confirmamos el pedido."
              />
              {!session && (
                <Campo
                  id="checkout-correo"
                  etiqueta="Correo"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={correo}
                  onChange={cambiar('correo', setCorreo)}
                  error={errores.correo}
                />
              )}
            </fieldset>

            <div className="space-y-4">
              <GrupoOpciones
                nombre="modalidad"
                leyenda="¿Cómo lo recibes?"
                opciones={opcionesModalidad}
                valor={modalidad}
                onCambiar={(v) => {
                  setModalidad(v);
                  trackModalidadElegida(v);
                }}
              />
              {modalidad === 'domicilio' && (
                <Campo
                  id="checkout-direccion"
                  etiqueta="Dirección de entrega"
                  autoComplete="street-address"
                  value={direccion}
                  onChange={cambiar('direccion', setDireccion)}
                  error={errores.direccion}
                  pista="Calle o carrera, barrio y una referencia."
                />
              )}
            </div>

            <GrupoOpciones
              nombre="metodo-pago"
              leyenda="¿Cómo pagas?"
              opciones={OPCIONES_PAGO}
              valor={metodoPago}
              onCambiar={(v) => {
                setMetodoPago(v);
                trackMetodoPagoElegido(v);
              }}
            />

            <Campo
              id="checkout-notas"
              etiqueta="Notas"
              opcional
              multilinea
              placeholder="Ej.: sin cebolla, pago con $50.000"
              value={notas}
              onChange={setNotas}
            />

            <div className="space-y-3">
              {error && (
                <Aviso ref={errorApiRef} tono="peligro" titulo="No pudimos enviar tu pedido">
                  {error}
                </Aviso>
              )}
              <button
                type="submit"
                disabled={enviando}
                className={`${BOTON_PRINCIPAL} w-full tabular-nums`}
              >
                {enviando ? (
                  <>
                    <Giro />
                    Enviando…
                  </>
                ) : (
                  `Pedir por ${formatPrecio(totalAPagar)}`
                )}
              </button>
              <p className="text-center text-nota text-tinta-2">
                En el siguiente paso confirmas el pedido por WhatsApp.
              </p>
            </div>
          </form>
        </div>
      </div>
    </Pagina>
  );
}
