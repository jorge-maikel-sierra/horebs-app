/** Cuántas cosas esperan. Rojo si alguien espera; gris si solo informa. */
export default function Globo({
  n,
  urgente = false,
  className = '',
}: {
  n: number;
  urgente?: boolean;
  className?: string;
}) {
  if (n <= 0) return null;
  return (
    <span
      className={`grid h-5 min-w-5 shrink-0 place-items-center rounded-full px-1.5 text-nota leading-none font-semibold tabular-nums ${
        urgente ? 'bg-accion text-sobre-accion' : 'bg-relleno text-tinta'
      } ${className}`}
    >
      {n > 99 ? '99+' : n}
    </span>
  );
}
