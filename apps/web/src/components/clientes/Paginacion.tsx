import { IconFlechaDer, IconFlechaIzq } from './iconos';

const NUMERO = new Intl.NumberFormat('es-CO');

const BASE =
  'presionable flex h-11 min-w-11 items-center justify-center gap-1 rounded-control px-3 text-apoyo font-semibold transition-colors';

/** Páginas visibles: primera, última y la actual con sus vecinas; el resto, "…". */
function ventana(pagina: number, paginas: number): (number | null)[] {
  const visibles = new Set(
    [1, paginas, pagina - 1, pagina, pagina + 1].filter(
      (p) => p >= 1 && p <= paginas,
    ),
  );
  const orden = [...visibles].sort((a, b) => a - b);
  const salida: (number | null)[] = [];
  orden.forEach((p, i) => {
    if (i > 0 && p - orden[i - 1] > 1) salida.push(null);
    salida.push(p);
  });
  return salida;
}

export default function Paginacion({
  pagina,
  paginas,
  total,
  porPagina,
  onCambiar,
}: {
  pagina: number;
  paginas: number;
  total: number;
  porPagina: number;
  onCambiar: (pagina: number) => void;
}) {
  if (paginas <= 1) return null;
  const desde = (pagina - 1) * porPagina + 1;
  const hasta = Math.min(total, pagina * porPagina);

  return (
    <nav
      aria-label="Paginación de clientes"
      className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-between"
    >
      <p className="text-apoyo text-tinta-2 tabular-nums">
        {NUMERO.format(desde)}–{NUMERO.format(hasta)} de {NUMERO.format(total)}
      </p>
      <ul className="flex flex-wrap items-center justify-center gap-1">
        <li>
          <button
            type="button"
            disabled={pagina <= 1}
            onClick={() => onCambiar(pagina - 1)}
            className={`${BASE} text-tinta-2 hover:bg-relleno disabled:opacity-40`}
          >
            <IconFlechaIzq />
            <span className="max-sm:sr-only">Anterior</span>
          </button>
        </li>
        {ventana(pagina, paginas).map((p, i) =>
          p === null ? (
            <li
              key={`e${i}`}
              aria-hidden="true"
              className="px-1 text-tinta-2"
            >
              …
            </li>
          ) : (
            <li key={p}>
              <button
                type="button"
                aria-current={p === pagina ? 'page' : undefined}
                aria-label={`Página ${p}`}
                onClick={() => onCambiar(p)}
                className={`${BASE} tabular-nums ${
                  p === pagina
                    ? 'bg-tinta text-superficie'
                    : 'text-tinta-2 hover:bg-relleno'
                }`}
              >
                {p}
              </button>
            </li>
          ),
        )}
        <li>
          <button
            type="button"
            disabled={pagina >= paginas}
            onClick={() => onCambiar(pagina + 1)}
            className={`${BASE} text-tinta-2 hover:bg-relleno disabled:opacity-40`}
          >
            <span className="max-sm:sr-only">Siguiente</span>
            <IconFlechaDer />
          </button>
        </li>
      </ul>
    </nav>
  );
}
