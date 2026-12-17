import type { Metadata } from 'next';
import EstadoVacio from '@/components/EstadoVacio';
import BarraPedido from '@/components/tienda/BarraPedido';
import EstadoTienda from '@/components/tienda/EstadoTienda';
import TarjetaProducto from '@/components/tienda/TarjetaProducto';
import { breadcrumbJsonLd, jsonLdScript } from '@/lib/json-ld';
import { masVendidosPrimero, type ProductoTienda } from '@/lib/menu-tienda';
import { NEGOCIO } from '@/lib/negocio';
import { openGraphPagina } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Catálogo | Pizzería Horebs',
  description:
    'Pizzas, panzerottis y bebidas de Pizzería Horebs en Riohacha. Pide en línea con entrega a domicilio o retiro en el local.',
  alternates: { canonical: '/catalogo' },
  openGraph: openGraphPagina('/catalogo'),
};

type Producto = ProductoTienda & { destacado: boolean; categoria_id: string };

type Categoria = { id: string; nombre: string; orden: number };

async function getCategorias(): Promise<Categoria[]> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';
  const res = await fetch(`${apiUrl}/catalogo/categorias`, { cache: 'no-store' });
  if (!res.ok) return [];
  return res.json();
}

async function getProductos(): Promise<Producto[]> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';
  const res = await fetch(`${apiUrl}/catalogo/productos`, { cache: 'no-store' });
  if (!res.ok) return [];
  return res.json();
}

export default async function CatalogoPage() {
  const [categorias, productos] = await Promise.all([
    getCategorias(),
    getProductos(),
  ]);

  if (productos.length === 0) {
    return (
      <div className="mx-auto max-w-2xl p-8 text-center">
        <h1 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50">
          Catálogo
        </h1>
        <EstadoVacio>Todavía no hay productos cargados en el catálogo.</EstadoVacio>
      </div>
    );
  }

  // Con foto primero: la tarjeta grande no tiene sentido sin ella.
  const destacados = productos
    .filter((p) => p.destacado)
    .sort((a, b) => Number(Boolean(b.imagen_url)) - Number(Boolean(a.imagen_url)));
  const resto = masVendidosPrimero(productos.filter((p) => !p.destacado));

  const breadcrumbLd = breadcrumbJsonLd([
    { nombre: 'Inicio', ruta: '/' },
    { nombre: 'Catálogo', ruta: '/catalogo' },
  ]);

  const itemListLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    itemListElement: productos
      .filter((p) => p.slug)
      .map((p, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        url: `https://${NEGOCIO.sitio}/menu/${p.slug}`,
        name: p.nombre,
      })),
  };

  return (
    <div data-tienda className="mx-auto max-w-4xl px-4 pt-6 pb-8 font-sistema text-tinta sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(breadcrumbLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: jsonLdScript(itemListLd) }}
      />

      <h1 className="text-titulo-grande">Arma tu pedido</h1>
      <div className="mt-1">
        <EstadoTienda />
      </div>

      {destacados.length > 0 && (
        <section aria-label="Destacados" className="mt-5 grid gap-3 sm:grid-cols-2">
          {destacados.map((p) => (
            <TarjetaProducto key={p.id} producto={p} destacada />
          ))}
        </section>
      )}

      {categorias.map((categoria) => {
        const productosCategoria = resto.filter((p) => p.categoria_id === categoria.id);
        if (productosCategoria.length === 0) return null;

        return (
          <section key={categoria.id} className="mt-8">
            <h2 className="text-titulo-hoja">{categoria.nombre}</h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {productosCategoria.map((p) => (
                <TarjetaProducto key={p.id} producto={p} />
              ))}
            </div>
          </section>
        );
      })}

      <BarraPedido />
    </div>
  );
}
