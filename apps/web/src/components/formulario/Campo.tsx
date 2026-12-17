import type { ReactNode } from 'react';

export function Contador({
  actual,
  limite,
}: {
  actual: number;
  limite: number;
}) {
  const excedido = actual > limite;
  return (
    <span
      className={`text-nota tabular-nums ${
        excedido
          ? 'font-semibold text-aviso'
          : 'text-tinta-2'
      }`}
    >
      {actual}/{limite}
      <span className="sr-only">
        {excedido
          ? ' caracteres, supera lo recomendado'
          : ' caracteres recomendados'}
      </span>
    </span>
  );
}

/** Etiqueta visible + ayuda + error, con ids predecibles para aria-describedby. */
export default function Campo({
  id,
  etiqueta,
  ayuda,
  error,
  contador,
  children,
}: {
  id: string;
  etiqueta: string;
  ayuda?: ReactNode;
  error?: string;
  contador?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <label
          htmlFor={id}
          className="text-nota text-tinta"
        >
          {etiqueta}
        </label>
        {contador}
      </div>
      {children}
      {ayuda && (
        <p
          id={`${id}-ayuda`}
          className="mt-1.5 text-nota text-tinta-2"
        >
          {ayuda}
        </p>
      )}
      {error && (
        <p
          id={`${id}-error`}
          className="mt-1.5 text-nota font-medium text-peligro"
        >
          {error}
        </p>
      )}
    </div>
  );
}

export function describedBy(id: string, tieneAyuda: boolean, error?: string) {
  const ids = [tieneAyuda ? `${id}-ayuda` : '', error ? `${id}-error` : ''];
  return ids.filter(Boolean).join(' ') || undefined;
}
