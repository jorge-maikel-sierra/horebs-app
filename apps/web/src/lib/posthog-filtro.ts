import type { CaptureResult } from 'posthog-js';

const esRutaDelPanel = (ruta: string) => ruta === '/admin' || ruta.startsWith('/admin/');

function esUrlDelPanel(url: string): boolean {
  try {
    return esRutaDelPanel(new URL(url).pathname);
  } catch {
    return false;
  }
}

/**
 * `before_send` de PostHog: el trabajo del equipo en /admin no se mide, para
 * que las cifras y los mapas de calor sean solo de clientes.
 */
export function descartarPanel(evento: CaptureResult | null): CaptureResult | null {
  if (!evento) return null;
  // `$identify` une la sesión con la cuenta, y las grabaciones del panel ya las
  // frena la lista de bloqueo del proyecto: recortarlas aquí las dañaría.
  if (evento.event === '$identify' || evento.event === '$snapshot') return evento;

  // Los mapas de calor se envían por lotes: un lote puede salir cuando ya se
  // cambió de página, así que manda la URL de cada dato y no la actual.
  if (evento.event === '$$heatmap') {
    const datos: Record<string, unknown> = evento.properties.$heatmap_data ?? {};
    const publicos = Object.entries(datos).filter(([url]) => !esUrlDelPanel(url));
    if (publicos.length === 0) return null;
    return {
      ...evento,
      properties: { ...evento.properties, $heatmap_data: Object.fromEntries(publicos) },
    };
  }

  return esRutaDelPanel(window.location.pathname) ? null : evento;
}
