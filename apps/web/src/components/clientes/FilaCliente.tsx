import Link from 'next/link';
import Resaltado from '@/components/pedidos/Resaltado';
import { BOTON_REDONDO } from '@/components/formulario/estilos';
import { formatPrecio } from '@/lib/formato';
import { etiquetaOrigen } from '@/lib/origen-venta';
import {
  claseAvatar,
  clienteDesde,
  enlaceWhatsapp,
  iniciales,
  nombreCompleto,
  tiempoRelativo,
  type ClienteDirectorio,
} from '@/lib/clientes-directorio';
import { IconWhatsapp } from './iconos';

const NUMERO = new Intl.NumberFormat('es-CO');

/**
 * Cliente en una fila: quién es, cuánto compra y cuándo fue la última vez.
 * Toda la fila abre el detalle (enlace extendido con `after:`); eliminar vive
 * allá, lejos de un toque por error.
 */
export default function FilaCliente({
  cliente: c,
  hoy,
  terminos,
}: {
  cliente: ClienteDirectorio;
  hoy: string;
  terminos: string[];
}) {
  const nombre = nombreCompleto(c);
  const whatsapp = enlaceWhatsapp(c.telefono);
  const compro = c.total_pedidos > 0;
  const buscando = terminos.length > 0;

  return (
    <li className="relative flex min-h-16 items-center gap-3 py-2.5 pr-2 pl-4 hover:bg-relleno">
      <span
        aria-hidden="true"
        className={`grid size-10 shrink-0 place-items-center rounded-full text-nota font-semibold ${claseAvatar(c.id)}`}
      >
        {iniciales(c)}
      </span>

      <div className="min-w-0 flex-1 lg:flex-[2]">
        <h2 className="truncate text-titular">
          <Link
            href={`/admin/clientes/${c.id}`}
            className="after:absolute after:inset-0 after:content-['']"
          >
            <Resaltado texto={nombre} terminos={terminos} />
          </Link>
        </h2>
        <p className="truncate text-nota text-tinta-2">
          {c.telefono ? <Resaltado texto={c.telefono} terminos={terminos} /> : 'Sin teléfono'}
          {/* Correo y dirección solo al buscar: explican por qué salió este cliente. */}
          {buscando && c.correo && (
            <>
              {' · '}
              <Resaltado texto={c.correo} terminos={terminos} />
            </>
          )}
          {buscando && c.direccion && (
            <>
              {' · '}
              <Resaltado texto={c.direccion} terminos={terminos} />
            </>
          )}
        </p>
        <p className="truncate text-nota text-tinta-2 lg:hidden">
          {compro
            ? c.ultimo_pedido
              ? `Compró ${tiempoRelativo(c.ultimo_pedido, hoy).toLowerCase()}`
              : `${c.total_pedidos} ${c.total_pedidos === 1 ? 'pedido' : 'pedidos'}`
            : 'Sin pedidos'}
        </p>
      </div>

      {compro ? (
        <p className="hidden flex-1 text-apoyo lg:block">
          {c.total_pedidos} {c.total_pedidos === 1 ? 'pedido' : 'pedidos'}
          <span className="block text-nota text-tinta-2">
            {c.ultimo_pedido ? tiempoRelativo(c.ultimo_pedido, hoy) : 'Sin fecha'}
          </span>
        </p>
      ) : (
        <p className="hidden flex-1 text-apoyo text-tinta-2 lg:block">
          Sin pedidos
          <span className="block text-nota">Desde {clienteDesde(c.created_at)}</span>
        </p>
      )}
      <p className="hidden flex-1 truncate text-apoyo text-tinta-2 xl:block">
        {compro && c.primer_origen && (
          <>
            {etiquetaOrigen(c.primer_origen)}
            <span className="block text-nota">Primer pedido</span>
          </>
        )}
      </p>
      <p className="shrink-0 text-right lg:w-32">
        <span className="block text-titular tabular-nums">{compro && formatPrecio(c.total_gastado)}</span>
        {c.puntos_actuales > 0 && (
          <span className="block text-nota text-tinta-2 tabular-nums">
            {NUMERO.format(c.puntos_actuales)} puntos
          </span>
        )}
      </p>

      {whatsapp ? (
        <a
          href={whatsapp}
          target="_blank"
          rel="noopener noreferrer"
          className={`${BOTON_REDONDO} relative z-10 !text-exito`}
        >
          <IconWhatsapp />
          <span className="sr-only">
            Escribir por WhatsApp a {nombre} (se abre en una pestaña nueva)
          </span>
        </a>
      ) : (
        <span aria-hidden="true" className="size-11 shrink-0" />
      )}
    </li>
  );
}
