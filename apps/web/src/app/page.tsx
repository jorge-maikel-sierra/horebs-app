import type { Metadata } from 'next';
import Link from 'next/link';
import BarraInicio from '@/components/inicio/BarraInicio';
import ComoFunciona from '@/components/inicio/ComoFunciona';
import Opiniones from '@/components/inicio/Opiniones';
import Portada from '@/components/inicio/Portada';
import Preguntas from '@/components/inicio/Preguntas';
import Tamanos from '@/components/inicio/Tamanos';
import Icono from '@/components/tienda/Icono';
import Pagina from '@/components/tienda/Pagina';
import TarjetaProducto from '@/components/tienda/TarjetaProducto';
import { BOTON_TEXTO } from '@/components/tienda/estilos';
import { FAQS } from '@/lib/faqs';
import { formatPrecio } from '@/lib/formato';
import { faqJsonLd, jsonLdScript } from '@/lib/json-ld';
import { conFotoPrimero, masVendidosPrimero, type ProductoTienda } from '@/lib/menu-tienda';
import { NEGOCIO } from '@/lib/negocio';
import { openGraphPagina } from '@/lib/seo';

const TITULO = `Pizza a domicilio en Riohacha | ${NEGOCIO.nombre}`;
const DESCRIPCION = `Pizza artesanal de masa crocante en Riohacha. Domicilio por ${formatPrecio(NEGOCIO.costoDomicilio)} o retiro en el local, de lunes a domingo de 4:00 a 11:00 pm. Pide online o por WhatsApp.`;

export const metadata: Metadata = {
  title: TITULO,
  description: DESCRIPCION,
  alternates: { canonical: '/' },
  openGraph: openGraphPagina('/', { title: TITULO, description: DESCRIPCION }),
};

type Producto = ProductoTienda & { destacado: boolean };

const ID_PORTADA = 'inicio';
const EN_PORTADA = 6;

async function getProductos(): Promise<Producto[]> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';
  try {
    const res = await fetch(`${apiUrl}/catalogo/productos`, { cache: 'no-store' });
    return res.ok ? await res.json() : [];
  } catch {
    // Sin API la portada, los datos del local y el WhatsApp siguen sirviendo.
    return [];
  }
}

export default async function Home() {
  const productos = await getProductos();
  const destacados = conFotoPrimero(productos.filter((p) => p.destacado));
  const masPedidos = masVendidosPrimero(productos.filter((p) => !p.destacado)).slice(
    0,
    Math.max(0, EN_PORTADA - destacados.length),
  );

  return (
    <Pagina>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(faqJsonLd(FAQS)) }}
      />
      <Portada id={ID_PORTADA} />

      {productos.length > 0 && (
        <>
          <section aria-labelledby="titulo-mas-pedidos" className="mt-10">
            <div className="flex items-center justify-between gap-3">
              <h2 id="titulo-mas-pedidos" className="text-titulo-hoja">
                Lo que más piden
              </h2>
              <Link href="/catalogo" className={`${BOTON_TEXTO} -mr-3`}>
                Ver todo
                <Icono nombre="flecha" tamano={16} />
              </Link>
            </div>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              {[...destacados, ...masPedidos].map((p) => (
                <TarjetaProducto key={p.id} producto={p} />
              ))}
            </div>
          </section>
          <Tamanos productos={productos} />
        </>
      )}

      <ComoFunciona />
      <Opiniones />
      <Preguntas />

      <BarraInicio idPortada={ID_PORTADA} />
    </Pagina>
  );
}
