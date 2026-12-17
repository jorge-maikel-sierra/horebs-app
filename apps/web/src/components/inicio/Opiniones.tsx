import Image from 'next/image';
import Icono from '@/components/tienda/Icono';
import IconoMarca from '@/components/tienda/IconoMarca';
import { BOTON_TEXTO, TARJETA } from '@/components/tienda/estilos';
import { getGoogleReviews, type GoogleReview } from '@/lib/google-reviews';
import { NEGOCIO } from '@/lib/negocio';

// Esta sección es de testimonios: muestra solo las reseñas de 4 y 5 estrellas.
// El promedio real y el enlace a todas siguen visibles, así que no se oculta
// nada a quien quiera verlas.
const RATING_MINIMO = 4;
const MAXIMO_VISIBLE = 4;

const RECOMENDACIONES = [
  {
    nombre: 'Sluurpy',
    href: 'https://co.sluurpy.com/riohacha/restaurante/7921075/pizzeria-horebs',
  },
  { nombre: 'Restaurant Guru', href: 'https://restaurantguru.com/Horebs-Riohacha' },
] as const;

const decimal = new Intl.NumberFormat('es-CO', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

function Estrellas({ rating }: { rating: number }) {
  const llenas = Math.round(rating);
  return (
    <p className="text-titular tracking-widest">
      <span aria-hidden="true">
        {'★'.repeat(llenas)}
        <span className="text-linea-control">{'☆'.repeat(5 - llenas)}</span>
      </span>
      <span className="sr-only">{llenas} de 5 estrellas</span>
    </p>
  );
}

function Opinion({ review }: { review: GoogleReview }) {
  return (
    <li className={`${TARJETA} flex flex-col gap-3 p-5`}>
      <Estrellas rating={review.rating} />
      <p className="line-clamp-5 text-cuerpo">{review.texto}</p>
      <div className="mt-auto flex items-center gap-2.5">
        {review.authorPhoto ? (
          <Image
            src={review.authorPhoto}
            alt=""
            width={36}
            height={36}
            className="size-9 shrink-0 rounded-full"
          />
        ) : (
          <span
            aria-hidden="true"
            className="grid size-9 shrink-0 place-items-center rounded-full bg-relleno text-titular"
          >
            {review.author.charAt(0).toUpperCase()}
          </span>
        )}
        <div className="min-w-0 text-nota">
          {review.authorProfileUrl ? (
            <a
              href={review.authorProfileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="block truncate py-0.5 hover:underline"
            >
              {review.author}
            </a>
          ) : (
            <p className="truncate">{review.author}</p>
          )}
          <p className="text-tinta-2">{review.tiempoRelativo}</p>
        </div>
      </div>
    </li>
  );
}

export default async function Opiniones() {
  const { reviews, rating, totalReseñas } = await getGoogleReviews();
  const visibles = reviews.filter((r) => r.rating >= RATING_MINIMO).slice(0, MAXIMO_VISIBLE);

  return (
    <section aria-labelledby="titulo-opiniones" className="mt-10">
      <h2 id="titulo-opiniones" className="text-titulo-hoja">
        Lo que dicen los clientes
      </h2>
      {rating !== null && (
        <p className="mt-1 text-apoyo text-tinta-2">
          <span className="font-semibold text-tinta">
            {decimal.format(rating)} <span aria-hidden="true">★</span>
            <span className="sr-only"> de 5 estrellas</span>
          </span>
          {totalReseñas !== null && ` en ${totalReseñas} reseñas de Google`}
        </p>
      )}
      {visibles.length > 0 && (
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {visibles.map((review) => (
            <Opinion key={review.id} review={review} />
          ))}
        </ul>
      )}
      <div className="mt-2 -ml-3 flex flex-wrap items-center">
        <a
          href={NEGOCIO.googleReviews}
          target="_blank"
          rel="noopener noreferrer"
          className={BOTON_TEXTO}
        >
          <IconoMarca marca="google" tamano={18} />
          Ver todas las reseñas
          <span className="sr-only"> (se abre en Google Maps)</span>
        </a>
        {RECOMENDACIONES.map((r) => (
          <a
            key={r.nombre}
            href={r.href}
            target="_blank"
            rel="noopener noreferrer"
            className={BOTON_TEXTO}
          >
            Recomendados en {r.nombre}
            <Icono nombre="flecha" tamano={16} />
            <span className="sr-only"> (se abre en una pestaña nueva)</span>
          </a>
        ))}
      </div>
    </section>
  );
}
