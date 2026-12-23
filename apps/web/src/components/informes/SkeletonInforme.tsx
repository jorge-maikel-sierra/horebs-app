/**
 * Placeholder con la misma grilla que la sección Resumen: hero, KPIs y
 * gráfico ocupan su lugar definitivo, así nada salta cuando llegan los datos.
 */
export default function SkeletonInforme() {
  return (
    <div role="status" aria-label="Cargando el informe" className="mt-5 grid gap-3 @2xl:gap-4 @4xl:grid-cols-12">
      <div className="esqueleto h-56 rounded-tarjeta @4xl:col-span-5 @4xl:h-auto" />
      <div className="grid grid-cols-2 gap-3 @2xl:grid-cols-4 @2xl:gap-4 @4xl:col-span-7 @4xl:grid-cols-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="esqueleto h-36 rounded-tarjeta" />
        ))}
      </div>
      <div className="esqueleto h-80 rounded-tarjeta @4xl:col-span-8" />
      <div className="esqueleto h-80 rounded-tarjeta @4xl:col-span-4" />
    </div>
  );
}
