import { TAMANOS } from '@/lib/menu-tienda';

const CENTRO = 32;
const RADIO_MAYOR = 30;
const CM_MAYOR = Math.max(...TAMANOS.map((t) => t.cm));

/** Pizza vista desde arriba, a escala real entre tamaños y con sus cortes. */
export default function Disco({
  cm,
  porciones,
  tamano = 64,
  className,
}: {
  cm: number;
  porciones: number;
  tamano?: number;
  className: string;
}) {
  const r = RADIO_MAYOR * (cm / CM_MAYOR);
  return (
    <svg viewBox="0 0 64 64" width={tamano} height={tamano} aria-hidden="true" className={className}>
      <circle cx={CENTRO} cy={CENTRO} r={r} strokeWidth="1.5" />
      {Array.from({ length: porciones / 2 }, (_, i) => (
        <line
          key={i}
          x1={CENTRO - r}
          y1={CENTRO}
          x2={CENTRO + r}
          y2={CENTRO}
          transform={`rotate(${(360 / porciones) * i} ${CENTRO} ${CENTRO})`}
        />
      ))}
    </svg>
  );
}
