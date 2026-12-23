import Pagina from './Pagina';

const TARJETAS = [1, 2, 3, 4, 5, 6];

/** Silueta de una página mientras llega: mismo tamaño que lo real, para que nada salte. */
export function CargandoTarjetas({ texto }: { texto: string }) {
  return (
    <Pagina>
      <p role="status" className="sr-only">
        {texto}
      </p>
      <div className="esqueleto h-9 w-52 rounded-control" />
      <div className="esqueleto mt-2 h-5 w-40 rounded-control" />
      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {TARJETAS.map((n) => (
          <div key={n} className={`esqueleto rounded-tarjeta ${n <= 2 ? 'h-80' : 'h-[120px]'}`} />
        ))}
      </div>
    </Pagina>
  );
}

export function CargandoDetalle({ texto }: { texto: string }) {
  return (
    <Pagina ancho="lectura">
      <p role="status" className="sr-only">
        {texto}
      </p>
      <div className="esqueleto h-5 w-32 rounded-control" />
      <div className="esqueleto mt-5 h-9 w-4/5 rounded-control" />
      <div className="esqueleto mt-5 aspect-video rounded-tarjeta" />
      <div className="esqueleto mt-3 h-72 rounded-tarjeta" />
    </Pagina>
  );
}
