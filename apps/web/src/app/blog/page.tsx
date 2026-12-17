import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import Pagina from '@/components/tienda/Pagina';
import Vacio from '@/components/tienda/Vacio';
import { BOTON_PRINCIPAL } from '@/components/tienda/estilos';
import { NEGOCIO } from '@/lib/negocio';
import { openGraphPagina } from '@/lib/seo';
import { formatFecha } from '@/lib/formato';

type PostResumen = {
  titulo: string;
  slug: string;
  resumen: string;
  imagen_url: string | null;
  etiqueta: string | null;
  publicado_en: string | null;
};

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

async function getPosts(): Promise<PostResumen[]> {
  const res = await fetch(`${API_URL}/blog/posts`, { cache: 'no-store' });
  if (!res.ok) return [];
  return res.json();
}

export const metadata: Metadata = {
  title: `Blog | ${NEGOCIO.nombre}`,
  description: `Novedades, recomendaciones y todo sobre pizza y comida en Riohacha, por ${NEGOCIO.nombre}.`,
  alternates: { canonical: '/blog' },
  openGraph: openGraphPagina('/blog'),
};

function TarjetaArticulo({ post, principal }: { post: PostResumen; principal: boolean }) {
  return (
    <article
      className={`presionable relative flex flex-col overflow-hidden rounded-tarjeta bg-superficie p-2 ${
        principal ? 'sm:col-span-2' : ''
      }`}
    >
      {post.imagen_url && (
        <div
          className={`relative w-full overflow-hidden rounded-foto bg-relleno ${
            principal ? 'aspect-video' : 'aspect-3/2'
          }`}
        >
          <Image
            src={post.imagen_url}
            alt=""
            fill
            preload={principal}
            unoptimized={post.imagen_url.endsWith('.svg')}
            sizes={principal ? '(min-width: 896px) 832px, 100vw' : '(min-width: 640px) 420px, 100vw'}
            className="object-cover"
          />
        </div>
      )}
      <div className="flex flex-1 flex-col gap-1.5 px-2 pt-3 pb-2">
        <h2 className={principal ? 'text-titulo-hoja' : 'text-titular'}>
          <Link href={`/blog/${post.slug}`} className="enlace-tarjeta">
            {post.titulo}
          </Link>
        </h2>
        <p className="line-clamp-2 text-apoyo text-tinta-2">{post.resumen}</p>
        <p className="mt-auto pt-1 text-nota text-tinta-2">
          {[post.etiqueta, post.publicado_en && formatFecha(post.publicado_en)]
            .filter(Boolean)
            .join(' · ')}
        </p>
      </div>
    </article>
  );
}

export default async function BlogPage() {
  const posts = await getPosts();

  return (
    <Pagina>
      <h1 className="text-titulo-grande">Blog</h1>
      <p className="mt-1 text-tinta-2">Guías, novedades y todo sobre pizza en Riohacha.</p>

      {posts.length === 0 ? (
        <Vacio
          icono="horno"
          accion={
            <Link href="/catalogo" className={BOTON_PRINCIPAL}>
              Ver el menú
            </Link>
          }
        >
          Todavía no hay artículos publicados.
        </Vacio>
      ) : (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {posts.map((post, i) => (
            <TarjetaArticulo key={post.slug} post={post} principal={i === 0} />
          ))}
        </div>
      )}
    </Pagina>
  );
}
