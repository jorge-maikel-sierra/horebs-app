import type { ReactNode } from 'react';

/** Mini gráfica de tendencia (sin ejes): solo la forma de los últimos días. */
export function Tendencia({ serie, className = '' }: { serie: number[]; className?: string }) {
  if (serie.length < 2) return null;
  const max = Math.max(...serie);
  const min = Math.min(...serie);
  const rango = max - min || 1;
  const puntos = serie
    .map((v, i) => `${(i / (serie.length - 1)) * 100},${22 - ((v - min) / rango) * 20}`)
    .join(' ');
  return (
    <svg viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true" className={`h-6 w-full ${className}`}>
      <polyline points={puntos} fill="none" stroke="currentColor" strokeWidth="1.8" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

/** Dato del día en una tarjeta baja: etiqueta, valor y la comparación con ayer. */
export default function KpiCompacto({
  icono,
  etiqueta,
  valor,
  detalle,
  serie,
  destacado = false,
}: {
  icono: ReactNode;
  etiqueta: string;
  valor: string;
  detalle?: string;
  serie?: number[];
  destacado?: boolean;
}) {
  return (
    <div
      className={`flex min-w-0 flex-col justify-between gap-1 rounded-xl border px-3 py-2.5 ${
        destacado
          ? 'border-transparent bg-[color:var(--pos-lateral)] text-white'
          : 'border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] text-[color:var(--pos-texto)]'
      }`}
    >
      <p
        className={`flex items-center gap-1.5 text-[11px] font-bold tracking-wide uppercase ${
          destacado ? 'text-white/80' : 'text-[color:var(--pos-secundario)]'
        }`}
      >
        <span className={destacado ? 'text-[color:var(--pos-acento)]' : 'text-accent-ink'}>{icono}</span>
        {etiqueta}
      </p>
      <p className={`[overflow-wrap:anywhere] font-extrabold tabular-nums ${destacado ? 'text-3xl' : 'text-xl'} leading-tight`}>
        {valor}
      </p>
      <div className="flex items-end justify-between gap-2">
        {detalle && (
          <p className={`truncate text-xs ${destacado ? 'text-white/75' : 'text-[color:var(--pos-secundario)]'}`}>
            {detalle}
          </p>
        )}
        {serie && (
          <div className={`w-20 shrink-0 ${destacado ? 'text-[color:var(--pos-acento)]' : 'text-accent-ink'}`}>
            <Tendencia serie={serie} />
          </div>
        )}
      </div>
    </div>
  );
}
