import { FOCO } from '@/components/formulario/estilos';

/**
 * Control segmentado (un grupo de botones `aria-pressed`) con contador opcional
 * por opción. Los botones envuelven en varias líneas: nunca hace scroll
 * horizontal, así no desborda en móvil.
 */
export default function Segmentado<T extends string>({
  etiqueta,
  valor,
  opciones,
  onCambiar,
  compacto = false,
  unaFilaEnMovil = false,
}: {
  etiqueta: string;
  valor: T;
  opciones: { valor: T; texto: string; conteo?: number }[];
  onCambiar: (v: T) => void;
  /** Botones de 32 px para barras de filtros densas. */
  compacto?: boolean;
  /** En teléfono: una sola fila con botones que se reparten el ancho (sin envolver). */
  unaFilaEnMovil?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label={etiqueta}
      className={`flex max-w-full gap-1 rounded-2xl bg-zinc-100 p-1 dark:bg-zinc-800/70 ${unaFilaEnMovil ? 'overflow-x-auto sm:flex-wrap sm:overflow-visible' : 'flex-wrap'}`}
    >
      {opciones.map((o) => {
        const activo = valor === o.valor;
        const vacio = o.conteo === 0 && !activo;
        return (
          <button
            key={o.valor}
            type="button"
            aria-pressed={activo}
            onClick={() => onCambiar(o.valor)}
            className={`btn-press flex ${compacto ? 'h-8 px-2.5' : 'h-9 px-3'} ${unaFilaEnMovil ? 'min-w-0 flex-1 justify-center gap-1 !px-1 text-xs sm:flex-none sm:gap-1.5 sm:!px-2.5 sm:text-sm' : 'shrink-0 gap-1.5 text-sm'} items-center rounded-xl font-semibold whitespace-nowrap transition-colors ${FOCO} ${
              activo
                ? 'bg-white text-zinc-900 shadow-sm dark:bg-zinc-700 dark:text-zinc-50'
                : vacio
                  ? 'text-zinc-400 hover:text-zinc-600 dark:text-zinc-500 dark:hover:text-zinc-300'
                  : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-zinc-50'
            }`}
          >
            {o.texto}
            {o.conteo !== undefined && (
              <span
                className={`text-xs font-bold tabular-nums ${
                  activo
                    ? 'text-accent-ink'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                {o.conteo}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
