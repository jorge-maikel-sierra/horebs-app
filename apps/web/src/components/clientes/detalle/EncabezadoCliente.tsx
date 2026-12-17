import Link from 'next/link';
import type { ReactNode } from 'react';
import {
  claseAvatar,
  clienteDesde,
  diasDesde,
  enlaceWhatsapp,
  iniciales,
  nombreCompleto,
  type ClienteDetalle,
} from '@/lib/clientes-directorio';
import {
  IconCorreo,
  IconLapiz,
  IconPapelera,
  IconTelefono,
  IconVolver,
  IconWhatsapp,
} from '../iconos';
import { BOTON_PELIGRO, BOTON_SECUNDARIO, BOTON_TEXTO } from '@/components/formulario/estilos';

function Etiqueta({
  children,
  tono,
}: {
  children: ReactNode;
  tono: 'naranja' | 'verde' | 'azul' | 'gris';
}) {
  const estilos = {
    naranja: 'bg-acento-suave text-acento-tinta',
    verde:
      'bg-exito-suave text-exito',
    azul: 'bg-relleno text-tinta',
    gris: 'bg-relleno text-tinta-2',
  };
  return (
    <span
      className={`rounded-full px-2.5 py-0.5 text-nota ${estilos[tono]}`}
    >
      {children}
    </span>
  );
}

export default function EncabezadoCliente({
  cliente: c,
  hoy,
  esAdmin,
  editando,
  onEditar,
  onEliminar,
}: {
  cliente: ClienteDetalle;
  hoy: string;
  esAdmin: boolean;
  editando: boolean;
  onEditar: () => void;
  onEliminar: () => void;
}) {
  const nombre = nombreCompleto(c);
  const whatsapp = enlaceWhatsapp(c.telefono);
  const digitos = (c.telefono ?? '').replace(/\D/g, '');
  const esNuevo = c.created_at ? diasDesde(c.created_at, hoy) < 30 : false;

  return (
    <header>
      <Link
        href="/admin/clientes"
        className={`${BOTON_TEXTO} -ml-3`}
      >
        <IconVolver />
        Clientes
      </Link>

      <div className="mt-1 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <span
            aria-hidden="true"
            className={`flex size-14 shrink-0 items-center justify-center rounded-full text-titular ${claseAvatar(c.id)}`}
          >
            {iniciales(c)}
          </span>
          <div className="min-w-0">
            <h1 data-titulo-pagina className="text-titulo-grande [overflow-wrap:anywhere]">
              {nombre}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              {c.total_pedidos >= 2 ? (
                <Etiqueta tono="verde">Recurrente</Etiqueta>
              ) : c.total_pedidos === 1 ? (
                <Etiqueta tono="naranja">Compró una vez</Etiqueta>
              ) : (
                <Etiqueta tono="gris">Sin pedidos</Etiqueta>
              )}
              {esNuevo && <Etiqueta tono="azul">Nuevo</Etiqueta>}
              {c.created_at && (
                <span className="text-nota text-tinta-2">
                  Cliente desde {clienteDesde(c.created_at)}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {whatsapp && (
            <a
              href={whatsapp}
              target="_blank"
              rel="noopener noreferrer"
              className={BOTON_SECUNDARIO}
            >
              <IconWhatsapp />
              WhatsApp
              <span className="sr-only"> (se abre en una pestaña nueva)</span>
            </a>
          )}
          {digitos && (
            <a
              href={`tel:${digitos}`}
              className={BOTON_SECUNDARIO}
            >
              <IconTelefono tamano={16} />
              Llamar
            </a>
          )}
          {c.correo && (
            <a
              href={`mailto:${c.correo}`}
              className={BOTON_SECUNDARIO}
            >
              <IconCorreo tamano={16} />
              Correo
            </a>
          )}
          <button
            type="button"
            aria-pressed={editando}
            onClick={onEditar}
            className={BOTON_SECUNDARIO}
          >
            <IconLapiz />
            {editando ? 'Cancelar edición' : 'Editar datos'}
          </button>
          {esAdmin && (
            <button
              type="button"
              onClick={onEliminar}
              className={BOTON_PELIGRO}
            >
              <IconPapelera />
              Eliminar
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
