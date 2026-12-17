import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import BarraPedido from '@/components/tienda/BarraPedido';
import ComprarProducto from '@/components/tienda/ComprarProducto';
import Icono from '@/components/tienda/Icono';
import TrackViewItem from '@/components/TrackViewItem';
import { masVendidosPrimero, type ProductoTienda } from '@/lib/menu-tienda';
import { NEGOCIO } from '@/lib/negocio';
import { openGraphPagina } from '@/lib/seo';
import { breadcrumbJsonLd, jsonLdScript } from '@/lib/json-ld';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

async function getProducto(slug: string): Promise<ProductoTienda | null> {
  const res = await fetch(`${API_URL}/catalogo/productos/${slug}`, {
    cache: 'no-store',
  });
  if (!res.ok) return null;
  return res.json();
}

async function getOtrasPizzasPopulares(slugActual: string): Promise<ProductoTienda[]> {
  const res = await fetch(`${API_URL}/catalogo/productos`, { cache: 'no-store' });
  if (!res.ok) return [];
  const productos: ProductoTienda[] = await res.json();

  return masVendidosPrimero(productos.filter((p) => p.slug && p.slug !== slugActual)).slice(0, 4);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const producto = await getProducto(slug);

  if (!producto) {
    return { title: `Producto no encontrado | ${NEGOCIO.nombre}` };
  }

  const title = `${producto.nombre} a domicilio en Riohacha | ${NEGOCIO.nombre}`;
  const description = producto.descripcion
    ? `${producto.descripcion} Pide en línea o por WhatsApp — domicilio en Riohacha.`
    : `${producto.nombre} a domicilio en Riohacha. Pide en línea o por WhatsApp.`;

  return {
    title,
    description,
    alternates: { canonical: `/menu/${slug}` },
    openGraph: openGraphPagina(`/menu/${slug}`, {
      title,
      description,
      ...(producto.imagen_url && { images: [producto.imagen_url] }),
    }),
  };
}

export default async function ProductoPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [producto, otrasPizzas] = await Promise.all([
    getProducto(slug),
    getOtrasPizzasPopulares(slug),
  ]);

  if (!producto) notFound();

  const altDescriptivo = `${producto.nombre} a domicilio en Riohacha`;

  const urlProducto = `/menu/${slug}`;
  const urlProductoAbsoluta = `https://${NEGOCIO.sitio}${urlProducto}`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: producto.nombre,
    description: producto.descripcion ?? undefined,
    image: producto.imagen_url ?? undefined,
    sku: producto.id,
    url: urlProductoAbsoluta,
    brand: { '@type': 'Brand', name: NEGOCIO.nombre },
    offers: producto.variantes.map((v) => ({
      '@type': 'Offer',
      name: v.nombre,
      price: String(v.precio_oferta ?? v.precio),
      priceCurrency: 'COP',
      availability: 'https://schema.org/InStock',
      url: urlProductoAbsoluta,
    })),
  };

  const breadcrumbLd = breadcrumbJsonLd([
    { nombre: 'Inicio', ruta: '/' },
    { nombre: 'Catálogo', ruta: '/catalogo' },
    { nombre: producto.nombre, ruta: urlProducto },
  ]);

  return (
    <div data-tienda className="mx-auto max-w-3xl px-4 pt-6 pb-8 font-sistema text-tinta sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(breadcrumbLd) }}
      />
      <TrackViewItem nombre={producto.nombre} variantes={producto.variantes} />

      <Link
        href="/catalogo"
        className="presionable -ml-2 inline-flex min-h-11 items-center gap-1 rounded-control pr-3 pl-1 text-apoyo text-acento-tinta"
      >
        <Icono nombre="atras" tamano={20} />
        Volver al menú
      </Link>

      <h1 className="mt-2 text-titulo-grande">{producto.nombre} a domicilio en Riohacha</h1>
      {producto.descripcion && (
        <p className="mt-2 text-cuerpo text-tinta-2">{producto.descripcion}</p>
      )}

      {producto.imagen_url && (
        <div className="relative mt-5 aspect-4/3 w-full overflow-hidden rounded-tarjeta bg-relleno sm:aspect-video">
          <Image
            src={producto.imagen_url}
            alt={altDescriptivo}
            fill
            sizes="(min-width: 768px) 720px, 100vw"
            className="object-cover"
            preload
          />
        </div>
      )}

      {producto.variantes.length > 0 && (
        <div className="mt-3">
          <ComprarProducto key={producto.id} producto={producto} />
        </div>
      )}

      {otrasPizzas.length > 0 && (
        <section className="mt-8">
          <h2 className="text-titulo-hoja">También piden</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {otrasPizzas.map((p) => (
              <Link
                key={p.id}
                href={`/menu/${p.slug}`}
                className="presionable flex min-h-14 items-center rounded-tarjeta bg-superficie px-4 text-titular"
              >
                {p.nombre}
              </Link>
            ))}
          </div>
        </section>
      )}

      <BarraPedido />
    </div>
  );
}
