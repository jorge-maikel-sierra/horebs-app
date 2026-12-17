import { nivelInsumo, proporcionNivel } from '@/lib/inventario-nivel';

const COLOR_BARRA = {
  negativo: 'bg-[color:var(--pos-error)]',
  bajo: 'bg-[color:var(--pos-acento)]',
  ok: 'bg-[color:var(--success-600)] dark:bg-[color:var(--success-500)]',
} as const;

/**
 * Nivel del insumo como una varilla de medir: el relleno es lo que hay y la
 * marca vertical a la mitad es el mínimo. Si el relleno no llega a la marca,
 * hay que reponer. El estado también va en texto en la fila, no solo en color.
 */
export default function NivelInsumo({
  stock,
  minimo,
}: {
  stock: number;
  minimo: number;
}) {
  const nivel = nivelInsumo(stock, minimo);
  const proporcion = proporcionNivel(stock, minimo);
  return (
    <div
      aria-hidden="true"
      className="relative h-2.5 w-full rounded-full bg-[color:var(--pos-skeleton)]"
    >
      <div
        className={`h-full rounded-full transition-[width] duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none ${COLOR_BARRA[nivel]}`}
        style={{ width: `${Math.max(proporcion * 100, nivel === 'negativo' ? 3 : 0)}%` }}
      />
      {minimo > 0 && (
        <span className="absolute -top-1 bottom-[-4px] left-1/2 w-0.5 -translate-x-1/2 rounded-full bg-[color:var(--pos-texto)]" />
      )}
    </div>
  );
}
