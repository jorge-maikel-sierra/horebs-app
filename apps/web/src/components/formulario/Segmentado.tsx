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
  /** Botones más estrechos, y de 36 px en computador, para filtros densos. */
  compacto?: boolean;
  /** En teléfono: una sola fila con botones que se reparten el ancho (sin envolver). */
  unaFilaEnMovil?: boolean;
}) {
  return (
    <div
      role="group"
      aria-label={etiqueta}
      className={`flex w-fit max-w-full gap-1 rounded-[1.375rem] bg-relleno p-1 ${unaFilaEnMovil ? 'overflow-x-auto max-sm:w-full sm:flex-wrap' : 'flex-wrap'}`}
    >
      {opciones.map((o) => {
        const activo = valor === o.valor;
        return (
          <button
            key={o.valor}
            type="button"
            aria-pressed={activo}
            onClick={() => onCambiar(o.valor)}
            className={`presionable flex items-center gap-1.5 rounded-full text-apoyo whitespace-nowrap ${compacto ? 'h-10 px-3 lg:h-9' : 'h-10 px-4'} ${unaFilaEnMovil ? 'justify-center max-sm:flex-1 max-sm:px-2' : 'shrink-0'} ${
              activo
                ? 'bg-pastilla font-semibold text-tinta shadow-(--sombra-pastilla)'
                : 'text-tinta-2 hover:text-tinta'
            }`}
          >
            {o.texto}
            {o.conteo !== undefined && (
              <span
                className="text-nota tabular-nums"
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
