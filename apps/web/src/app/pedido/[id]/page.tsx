import Link from 'next/link';
import { NEGOCIO, whatsappUrl } from '@/lib/negocio';
import { formatPrecio } from '@/lib/formato';
import BotonCopiar from '@/components/BotonCopiar';
import Aviso from '@/components/tienda/Aviso';
import EstadoPedido from '@/components/tienda/EstadoPedido';
import IconoMarca from '@/components/tienda/IconoMarca';
import Pagina from '@/components/tienda/Pagina';
import ResumenPedido from '@/components/tienda/ResumenPedido';
import Vacio from '@/components/tienda/Vacio';
import {
  BOTON_PRINCIPAL,
  BOTON_SECUNDARIO,
  BOTON_TEXTO,
  TARJETA,
} from '@/components/tienda/estilos';
import TrackPurchase from '@/components/TrackPurchase';

type PedidoItem = {
  variante_id: string | null;
  producto_nombre: string;
  variante_nombre: string;
  cantidad: number;
  precio_unitario: number;
  subtotal: number;
};

type Pedido = {
  id: string;
  cliente: { nombre: string; apellido: string | null; telefono: string };
  modalidad: string;
  direccion_entrega: string | null;
  costo_domicilio: number;
  metodo_pago: string;
  pago_efectivo?: number | null;
  pago_transferencia?: number | null;
  estado: string;
  total: number;
  notas: string | null;
  items: PedidoItem[];
  puntos_canjeados: number;
  descuento_puntos: number;
  puntos_ganados: number;
};

const TITULOS: Record<string, string> = {
  pendiente: 'Falta un paso',
  confirmado: 'Recibimos tu pedido',
  en_preparacion: 'Tu pedido está en el horno',
  en_camino: 'Tu pedido va en camino',
  entregado: 'Buen provecho',
  cancelado: 'Este pedido se canceló',
};

const METODOS_PAGO: Record<string, string> = {
  efectivo: 'Efectivo',
  transferencia: 'Transferencia',
  tarjeta: 'Tarjeta',
  mixto: 'Mitad efectivo, mitad transferencia',
};

async function getPedido(id: string): Promise<Pedido | null> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';
  const res = await fetch(`${apiUrl}/pedidos/${id}`, { cache: 'no-store' });
  if (!res.ok) return null;
  return res.json();
}

function mensajeWhatsapp(pedido: Pedido): string {
  const esDomicilio = pedido.modalidad === 'domicilio';
  const lineas = [
    '🌐 *Pedido desde la página web* — llega por WhatsApp, no es un chat en vivo.',
    '',
    `¡Hola! Quiero confirmar mi pedido #${pedido.id.slice(0, 8)}:`,
    '',
    ...pedido.items.map(
      (i) => `• ${i.cantidad}x ${i.producto_nombre} (${i.variante_nombre})`,
    ),
    '',
    ...(esDomicilio
      ? [`Domicilio: ${formatPrecio(pedido.costo_domicilio)}`]
      : []),
    ...(pedido.descuento_puntos > 0
      ? [`Descuento por ${pedido.puntos_canjeados} puntos: -${formatPrecio(pedido.descuento_puntos)}`]
      : []),
    `*Total: ${formatPrecio(pedido.total)}*`,
    `Modalidad: ${esDomicilio ? 'Domicilio' : 'Retiro en local'}`,
    ...(esDomicilio && pedido.direccion_entrega
      ? [`Dirección: ${pedido.direccion_entrega}`]
      : []),
    `Método de pago: ${
      pedido.metodo_pago === 'mixto'
        ? `mitad efectivo (${formatPrecio(pedido.pago_efectivo ?? 0)}) y mitad transferencia (${formatPrecio(pedido.pago_transferencia ?? 0)})`
        : pedido.metodo_pago
    }`,
    `Nombre: ${pedido.cliente.nombre}${pedido.cliente.apellido ? ` ${pedido.cliente.apellido}` : ''}`,
  ];
  return lineas.join('\n');
}

export default async function PedidoConfirmacionPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const pedido = await getPedido(id);

  if (!pedido) {
    return (
      <Pagina ancho="lectura">
        <Vacio
          icono="recibido"
          titulo="No encontramos ese pedido"
          accion={
            <Link href="/catalogo" className={BOTON_PRINCIPAL}>
              Ver el menú
            </Link>
          }
        >
          Revisa que el enlace esté completo o arma un pedido nuevo.
        </Vacio>
      </Pagina>
    );
  }

  const esDomicilio = pedido.modalidad === 'domicilio';
  const porConfirmar = pedido.estado === 'pendiente';
  const urlWhatsapp = whatsappUrl(
    porConfirmar
      ? mensajeWhatsapp(pedido)
      : `¡Hola! Les escribo por mi pedido #${pedido.id.slice(0, 8)}.`,
  );
  const cancelado = pedido.estado === 'cancelado';
  const esMixto = pedido.metodo_pago === 'mixto';
  const aTransferir = esMixto ? (pedido.pago_transferencia ?? 0) : pedido.total;
  const pideTransferir =
    (pedido.metodo_pago === 'transferencia' || (esMixto && aTransferir > 0)) &&
    !cancelado &&
    pedido.estado !== 'entregado';

  const datos = [
    { etiqueta: 'Entrega', valor: esDomicilio ? 'Domicilio' : 'Lo recoges en el local' },
    esDomicilio
      ? { etiqueta: 'Dirección', valor: pedido.direccion_entrega, privado: true }
      : { etiqueta: 'Dónde', valor: NEGOCIO.direccion },
    { etiqueta: 'Pago', valor: METODOS_PAGO[pedido.metodo_pago] ?? pedido.metodo_pago },
  ].filter((d) => d.valor);

  return (
    <Pagina ancho="lectura">
      <TrackPurchase
        id={pedido.id}
        total={pedido.total}
        costoDomicilio={pedido.costo_domicilio}
        items={pedido.items}
      />
      <p className="text-apoyo text-tinta-2">Pedido #{pedido.id.slice(0, 8)}</p>
      <h1 className="text-titulo-grande">{TITULOS[pedido.estado] ?? 'Tu pedido'}</h1>
      {porConfirmar && (
        <p className="mt-2 text-tinta-2">
          Ya tenemos tu pedido. Confírmalo por WhatsApp para que empecemos a prepararlo.
        </p>
      )}

      <div className="mt-5 space-y-3">
        {!cancelado && (
          <a
            href={urlWhatsapp}
            target="_blank"
            rel="noopener noreferrer"
            className={`${porConfirmar ? BOTON_PRINCIPAL : BOTON_SECUNDARIO} w-full`}
          >
            <IconoMarca marca="whatsapp" />
            {porConfirmar ? 'Confirmar por WhatsApp' : 'Escribirnos por este pedido'}
          </a>
        )}

        {!porConfirmar && !cancelado && (
          <EstadoPedido estado={pedido.estado} esDomicilio={esDomicilio} />
        )}

        {pideTransferir && (
          <section aria-labelledby="titulo-transferir" className={`${TARJETA} p-5`}>
            <h2 id="titulo-transferir" className="text-titulo-hoja">
              Transfiere {formatPrecio(aTransferir)}
            </h2>
            <div className="mt-3 flex items-center justify-between gap-3 rounded-control bg-relleno py-2 pr-2 pl-4">
              <p>
                <span className="block text-nota text-tinta-2">
                  Llave de {NEGOCIO.transferencia.banco}
                </span>
                <span className="text-titular tabular-nums">{NEGOCIO.transferencia.llave}</span>
              </p>
              <BotonCopiar texto={NEGOCIO.transferencia.llave} className={BOTON_TEXTO} />
            </div>
            <p className="mt-3 text-apoyo text-tinta-2">
              Manda el comprobante por WhatsApp junto con la confirmación.
              {esMixto && ` Los ${formatPrecio(pedido.pago_efectivo ?? 0)} restantes los pagas en efectivo al recibir.`}
            </p>
          </section>
        )}

        <ResumenPedido
          lineas={pedido.items.map((i, indice) => ({
            id: i.variante_id ?? String(indice),
            nombre: i.producto_nombre,
            detalle: i.variante_nombre,
            cantidad: i.cantidad,
            subtotal: i.subtotal,
          }))}
          domicilio={esDomicilio ? pedido.costo_domicilio : 0}
          descuento={{
            etiqueta: `Descuento por ${pedido.puntos_canjeados} puntos`,
            valor: pedido.descuento_puntos,
          }}
          total={pedido.total}
        >
          <dl className="mt-4 space-y-1.5 border-t border-linea pt-4 text-apoyo">
            {datos.map((d) => (
              <div key={d.etiqueta} className="flex justify-between gap-6">
                <dt className="shrink-0 text-tinta-2">{d.etiqueta}</dt>
                <dd data-ph-mask={d.privado} className="min-w-0 text-right wrap-anywhere">
                  {d.valor}
                </dd>
              </div>
            ))}
          </dl>
        </ResumenPedido>

        {pedido.puntos_ganados > 0 && !cancelado && (
          <Aviso tono="exito" titulo={`Ganaste ${pedido.puntos_ganados} puntos`}>
            Quedan guardados con tu número de teléfono para canjear descuentos en otra compra.
          </Aviso>
        )}
      </div>

      <div className="mt-4 text-center">
        <Link href="/catalogo" className={BOTON_TEXTO}>
          Volver al menú
        </Link>
      </div>
    </Pagina>
  );
}
