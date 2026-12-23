import type { ReactNode } from 'react';

/**
 * Esqueletos con la forma de lo que va a llegar, para que nada salte. El
 * texto oculto avisa al lector de pantalla; los bloques no se anuncian.
 */
export function Cargando({ texto = 'Cargando…', children }: { texto?: string; children: ReactNode }) {
  return (
    <div role="status">
      <span className="sr-only">{texto}</span>
      <div aria-hidden="true">{children}</div>
    </div>
  );
}

function Bloques({ n, className }: { n: number; className: string }) {
  return Array.from({ length: n }, (_, i) => <div key={i} className={`esqueleto ${className}`} />);
}

/** La fila de columnas por día y la tarjeta de clientes por recuperar. */
export function HuecoNegocio() {
  return (
    <div className="grid flex-1 gap-4 @3xl:grid-cols-12">
      <div className="esqueleto h-72 rounded-tarjeta @3xl:col-span-7" />
      <div className="esqueleto h-72 rounded-tarjeta @3xl:col-span-5" />
    </div>
  );
}

/** Misma rejilla que TiraMetricas: título y tarjetas. */
export function HuecoMetricas({ n = 6 }: { n?: number }) {
  return (
    <div className="@container">
      <div className="esqueleto h-5 w-48 rounded-full!" />
      <div className="mt-3 grid grid-cols-2 gap-3 @3xl:grid-cols-3">
        <Bloques n={n} className="h-32 rounded-tarjeta" />
      </div>
    </div>
  );
}

export function HuecoPaneles({ n = 2, alto = 'h-80' }: { n?: number; alto?: string }) {
  return (
    <div className="grid gap-4 @4xl:grid-cols-2">
      <Bloques n={n} className={`${alto} rounded-tarjeta`} />
    </div>
  );
}

export function EsqueletoEjecutivo() {
  return (
    <Cargando texto="Cargando el resumen de marketing">
      <div className="mt-5 space-y-4">
        <div className="grid gap-4 @5xl:grid-cols-12">
          <div className="flex flex-col gap-4 @5xl:col-span-8">
            <div className="esqueleto h-80 rounded-tarjeta @lg:h-72" />
            <HuecoNegocio />
          </div>
          <div className="esqueleto h-96 rounded-tarjeta @5xl:col-span-4 @5xl:h-auto" />
        </div>
        <div className="grid gap-4 @4xl:grid-cols-12">
          <div className="esqueleto h-72 rounded-tarjeta @4xl:col-span-4" />
          <div className="grid gap-3 @xl:grid-cols-3 @4xl:col-span-8">
            <Bloques n={3} className="h-48 rounded-tarjeta @4xl:h-auto" />
          </div>
        </div>
      </div>
    </Cargando>
  );
}

/** Rentabilidad, Operación, Clientes y Margen: tiras de métricas. */
export function EsqueletoNegocio({ paneles = false }: { paneles?: boolean }) {
  return (
    <Cargando texto="Calculando con todo el historial">
      <div className="mt-5 space-y-6">
        <HuecoMetricas />
        {paneles ? <HuecoPaneles /> : <HuecoMetricas />}
      </div>
    </Cargando>
  );
}

export function EsqueletoGoogle() {
  return (
    <Cargando texto="Cargando Google Ads">
      <div className="mt-6 space-y-6">
        <div className="grid grid-cols-2 gap-3 @3xl:grid-cols-3 @6xl:grid-cols-6">
          <Bloques n={6} className="h-40 rounded-tarjeta" />
        </div>
        <div className="esqueleto h-24 rounded-tarjeta" />
        <div className="grid gap-6 @5xl:grid-cols-2">
          <Bloques n={2} className="h-80 rounded-tarjeta" />
        </div>
      </div>
    </Cargando>
  );
}

export function EsqueletoTabla() {
  return (
    <Cargando texto="Cargando campañas">
      <div className="mt-5 space-y-2">
        <Bloques n={6} className="h-28 rounded-tarjeta @3xl:h-14 @3xl:rounded-2xl" />
      </div>
    </Cargando>
  );
}

export function EsqueletoTarjetas() {
  return (
    <Cargando texto="Cargando">
      <div className="mt-5 grid gap-4 @xl:grid-cols-2 @5xl:grid-cols-3">
        <Bloques n={6} className="h-64 rounded-tarjeta" />
      </div>
    </Cargando>
  );
}
