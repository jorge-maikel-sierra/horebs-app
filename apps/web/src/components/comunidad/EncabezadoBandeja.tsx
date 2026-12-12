import type { ReactNode } from 'react';

export function Cifra({
  valor,
  etiqueta,
  destacada = false,
}: {
  valor: string | number;
  etiqueta: string;
  destacada?: boolean;
}) {
  return (
    <div className="flex flex-row-reverse items-baseline justify-end gap-1 whitespace-nowrap">
      <dt className="text-xs text-[color:var(--pos-secundario)]">{etiqueta}</dt>
      <dd
        className={`text-sm font-semibold tabular-nums ${
          destacada ? 'text-[color:var(--pos-primario)]' : 'text-[color:var(--pos-texto)]'
        }`}
      >
        {valor}
      </dd>
    </div>
  );
}

/** Título accesible y las cifras del canal (la navegación vive en el layout). */
export default function EncabezadoBandeja({
  titulo,
  children,
}: {
  titulo: string;
  children?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-center gap-x-5 gap-y-2 pb-3">
      <h1 className="sr-only">{titulo}</h1>
      {children && (
        <dl className="flex flex-wrap items-baseline gap-x-4 gap-y-1">{children}</dl>
      )}
    </header>
  );
}
