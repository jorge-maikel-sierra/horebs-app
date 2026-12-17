import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import { NEGOCIO, whatsappUrl } from '@/lib/negocio';
import { openGraphPagina } from '@/lib/seo';
import WhatsappCta from '@/components/WhatsappCta';
import EstadoTienda from '@/components/tienda/EstadoTienda';
import Icono from '@/components/tienda/Icono';
import IconoMarca from '@/components/tienda/IconoMarca';
import Pagina from '@/components/tienda/Pagina';
import { BOTON_PRINCIPAL, TARJETA } from '@/components/tienda/estilos';
import { formatPrecio } from '@/lib/formato';

export const metadata: Metadata = {
  title: 'Contacto | Pizzería Horebs',
  description:
    'Dirección, horario y WhatsApp de Pizzería Horebs en Riohacha, La Guajira.',
  alternates: { canonical: '/contacto' },
  openGraph: openGraphPagina('/contacto'),
};

const FILA = 'flex min-h-16 items-center gap-3.5 border-t border-linea px-5 py-3.5 first:border-t-0';

function Dato({ icono, etiqueta, valor }: { icono: ReactNode; etiqueta: string; valor: string }) {
  return (
    <>
      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-relleno">{icono}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-nota text-tinta-2">{etiqueta}</span>
        <span className="block text-titular">{valor}</span>
      </span>
    </>
  );
}

export default function ContactoPage() {
  const mensajeWhatsapp = whatsappUrl('¡Hola! Quiero hacer un pedido.');
  const urlMapa = `https://www.google.com/maps/search/?api=1&query=${NEGOCIO.latitud},${NEGOCIO.longitud}`;

  return (
    <Pagina ancho="lectura">
      <h1 className="text-titulo-grande">Contacto</h1>
      <div className="mt-1">
        <EstadoTienda />
      </div>

      <WhatsappCta href={mensajeWhatsapp} className={`${BOTON_PRINCIPAL} mt-5 w-full`}>
        <IconoMarca marca="whatsapp" />
        Escríbenos por WhatsApp
      </WhatsappCta>

      <div className={`${TARJETA} mt-3`}>
        <WhatsappCta href={mensajeWhatsapp} className={FILA}>
          <Dato
            icono={<IconoMarca marca="whatsapp" />}
            etiqueta="WhatsApp"
            valor={NEGOCIO.whatsapp}
          />
          <Icono nombre="flecha" tamano={18} />
        </WhatsappCta>
        <a href={urlMapa} target="_blank" rel="noopener noreferrer" className={FILA}>
          <Dato icono={<Icono nombre="pin" />} etiqueta="Dirección" valor={NEGOCIO.direccion} />
          <span className="sr-only"> (abre el mapa)</span>
          <Icono nombre="flecha" tamano={18} />
        </a>
        <div className={FILA}>
          <Dato icono={<Icono nombre="reloj" />} etiqueta="Horario" valor={NEGOCIO.horario} />
        </div>
        <div className={FILA}>
          <Dato
            icono={<Icono nombre="moto" />}
            etiqueta="Domicilios"
            valor={`A ${NEGOCIO.coberturaDomicilio} por ${formatPrecio(NEGOCIO.costoDomicilio)}`}
          />
        </div>
      </div>

      <div className="mt-3 overflow-hidden rounded-tarjeta bg-relleno">
        <iframe
          title="Ubicación de Pizzería Horebs"
          src={NEGOCIO.mapaEmbedUrl}
          className="block h-80 w-full"
          loading="lazy"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
    </Pagina>
  );
}
