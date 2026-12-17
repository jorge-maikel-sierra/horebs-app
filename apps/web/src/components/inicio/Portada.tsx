import Image from 'next/image';
import Link from 'next/link';
import WhatsappCta from '@/components/WhatsappCta';
import EstadoTienda from '@/components/tienda/EstadoTienda';
import IconoMarca from '@/components/tienda/IconoMarca';
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO } from '@/components/tienda/estilos';
import { whatsappUrl } from '@/lib/negocio';

export default function Portada({ id }: { id: string }) {
  return (
    <section
      id={id}
      aria-label="Inicio"
      className="grid overflow-hidden rounded-hoja bg-marca-mar text-sobre-mar sm:grid-cols-2"
    >
      <div className="relative aspect-5/4 sm:order-2 sm:aspect-auto sm:min-h-[460px]">
        <Image
          src="/hero-pizza-especial.webp"
          alt="Pizza Horebs Especial recién horneada, con el queso derretido"
          fill
          preload
          sizes="(min-width: 896px) 432px, (min-width: 640px) 50vw, 100vw"
          className="object-cover"
        />
      </div>
      <div className="flex flex-col justify-center p-5 sm:p-8">
        <EstadoTienda sobreMar />
        <h1 className="mt-2 text-titulo-grande sm:text-[2.75rem]">
          Pizza artesanal a domicilio en Riohacha
        </h1>
        <p className="mt-3 text-cuerpo">
          Masa crocante, bien cargada de queso y recién salida del horno.
        </p>
        <div className="mt-5 grid gap-2">
          <Link href="/catalogo" className={BOTON_PRINCIPAL}>
            Arma tu pedido
          </Link>
          <WhatsappCta
            href={whatsappUrl('¡Hola! Quiero hacer un pedido.')}
            className={`${BOTON_SECUNDARIO} bg-white/15! text-sobre-mar!`}
          >
            <IconoMarca marca="whatsapp" />
            Pedir por WhatsApp
          </WhatsappCta>
        </div>
      </div>
    </section>
  );
}
