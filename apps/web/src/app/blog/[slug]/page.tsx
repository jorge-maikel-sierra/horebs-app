import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { NEGOCIO } from '@/lib/negocio';
import { openGraphPagina } from '@/lib/seo';
import { AUTOR } from '@/lib/autor';
import { formatFecha } from '@/lib/formato';
import { breadcrumbJsonLd, jsonLdScript } from '@/lib/json-ld';
import BlogLikeButton from '@/components/BlogLikeButton';
import BlogComentarios from '@/components/BlogComentarios';
import Icono from '@/components/tienda/Icono';
import Pagina from '@/components/tienda/Pagina';
import { BOTON_PRINCIPAL, BOTON_TEXTO, TARJETA } from '@/components/tienda/estilos';

type Post = {
  titulo: string;
  slug: string;
  resumen: string;
  contenido: string;
  imagen_url: string | null;
  etiqueta: string | null;
  publicado_en: string | null;
};

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

async function getPost(slug: string): Promise<Post | null> {
  const res = await fetch(`${API_URL}/blog/posts/${slug}`, {
    cache: 'no-store',
  });
  if (!res.ok) return null;
  return res.json();
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPost(slug);

  if (!post) {
    return { title: `Artículo no encontrado | ${NEGOCIO.nombre}` };
  }

  // Algunos títulos ya nombran el negocio; no se repite el sufijo.
  const title = post.titulo.includes(NEGOCIO.nombre)
    ? post.titulo
    : `${post.titulo} | ${NEGOCIO.nombre}`;
  const ruta = `/blog/${slug}`;

  return {
    title,
    description: post.resumen,
    alternates: { canonical: ruta },
    openGraph: openGraphPagina(ruta, {
      title,
      description: post.resumen,
      type: 'article',
      // La genera opengraph-image.tsx: las portadas son SVG y WhatsApp y
      // Facebook no las previsualizan. Se enlaza explícita porque al definir
      // openGraph aquí Next no la agrega sola.
      images: [{ url: `${ruta}/opengraph-image`, width: 1200, height: 630, alt: post.titulo }],
    }),
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = await getPost(slug);

  if (!post) notFound();

  const urlArticulo = `/blog/${slug}`;
  const urlArticuloAbsoluta = `https://${NEGOCIO.sitio}${urlArticulo}`;
  const logoUrl = `https://${NEGOCIO.sitio}/logo-horebs.png`;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.titulo,
    description: post.resumen,
    image: post.imagen_url ?? undefined,
    datePublished: post.publicado_en ?? undefined,
    mainEntityOfPage: urlArticuloAbsoluta,
    author: { '@type': 'Organization', name: NEGOCIO.nombre },
    publisher: {
      '@type': 'Organization',
      name: NEGOCIO.nombre,
      logo: { '@type': 'ImageObject', url: logoUrl },
    },
  };

  const breadcrumbLd = breadcrumbJsonLd([
    { nombre: 'Inicio', ruta: '/' },
    { nombre: 'Blog', ruta: '/blog' },
    { nombre: post.titulo, ruta: urlArticulo },
  ]);

  return (
    <Pagina ancho="lectura" como="article">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(breadcrumbLd) }}
      />

      <Link href="/blog" className={`${BOTON_TEXTO} -ml-2 pl-1!`}>
        <Icono nombre="atras" tamano={20} />
        Todos los artículos
      </Link>

      <h1 className="mt-2 text-titulo-grande">{post.titulo}</h1>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element -- URL externa de Google, no vale la pena optimizarla con next/image. */}
          <img src={AUTOR.fotoUrl} alt="" className="size-10 shrink-0 rounded-full object-cover" />
          <div>
            <p className="text-apoyo font-semibold">{AUTOR.nombre}</p>
            <p className="text-nota text-tinta-2">
              {[post.publicado_en && formatFecha(post.publicado_en), post.etiqueta]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
        </div>
        <BlogLikeButton slug={slug} />
      </div>

      {post.imagen_url && (
        <div className="relative mt-5 aspect-video w-full overflow-hidden rounded-tarjeta bg-relleno">
          <Image
            src={post.imagen_url}
            alt=""
            fill
            unoptimized={post.imagen_url.endsWith('.svg')}
            sizes="(min-width: 672px) 624px, 100vw"
            className="object-cover"
            preload
          />
        </div>
      )}

      <div className="blog-content mt-6">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{post.contenido}</ReactMarkdown>
      </div>

      <aside className={`${TARJETA} mt-10 flex flex-col items-start gap-4 p-5 sm:flex-row sm:items-center sm:justify-between`}>
        <div>
          <p className="text-titulo-hoja">¿Se te antojó una?</p>
          <p className="mt-1 text-apoyo text-tinta-2">
            Llevamos a {NEGOCIO.coberturaDomicilio} en {NEGOCIO.tiempoEntrega}.
          </p>
        </div>
        <Link href="/catalogo" className={`${BOTON_PRINCIPAL} w-full shrink-0 sm:w-auto`}>
          Arma tu pedido
        </Link>
      </aside>

      <div className="mt-10">
        <BlogComentarios slug={slug} />
      </div>
    </Pagina>
  );
}
