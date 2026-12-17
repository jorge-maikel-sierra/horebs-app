/** Mini gráfica de tendencia (sin ejes): solo la forma de los últimos días. */
export function Tendencia({ serie, className = 'h-6' }: { serie: number[]; className?: string }) {
  if (serie.length < 2) return null;
  const max = Math.max(...serie);
  const min = Math.min(...serie);
  const rango = max - min || 1;
  const puntos = serie
    .map((v, i) => `${(i / (serie.length - 1)) * 100},${22 - ((v - min) / rango) * 20}`)
    .join(' ');
  return (
    <svg viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true" className={`w-full ${className}`}>
      <polyline points={puntos} fill="none" stroke="currentColor" strokeWidth="1.8" vectorEffect="non-scaling-stroke" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
