import type { Metadata } from 'next';
import WhatsappCta from '@/components/WhatsappCta';
import BarraPedido from '@/components/tienda/BarraPedido';
import EstadoTienda from '@/components/tienda/EstadoTienda';
import Pagina from '@/components/tienda/Pagina';
import TarjetaProducto from '@/components/tienda/TarjetaProducto';
import Vacio from '@/components/tienda/Vacio';
import { BOTON_PRINCIPAL } from '@/components/tienda/estilos';
import { breadcrumbJsonLd, jsonLdScript } from '@/lib/json-ld';
import { conFotoPrimero, masVendidosPrimero, type ProductoTienda } from '@/lib/menu-tienda';
import { NEGOCIO, whatsappUrl } from '@/lib/negocio';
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
      <Pagina>
        <Vacio
          icono="horno"
          titulo="El menú no está disponible"
          accion={
            <WhatsappCta
              href={whatsappUrl('¡Hola! Quiero hacer un pedido.')}
              className={BOTON_PRINCIPAL}
            >
              Pedir por WhatsApp
            </WhatsappCta>
          }
        >
          No pudimos cargar los productos. Mientras tanto, te tomamos el pedido por WhatsApp.
        </Vacio>
      </Pagina>
    );
  }

  const destacados = conFotoPrimero(productos.filter((p) => p.destacado));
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
    <Pagina>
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
    </Pagina>
  );
}
