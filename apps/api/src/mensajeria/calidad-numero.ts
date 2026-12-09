/**
 * Calificación de calidad que Meta le pone al número de WhatsApp del bot
 * según los bloqueos y reportes de los últimos 7 días. Si baja de verde,
 * Meta puede bajar el límite de envíos o pausar plantillas: la reactivación
 * se apaga sola (decisión de Jorge, 9 dic 2026).
 */
export type CalidadNumero = 'GREEN' | 'YELLOW' | 'RED' | 'UNKNOWN';

const CALIDADES = new Set<string>(['GREEN', 'YELLOW', 'RED', 'UNKNOWN']);

/** UNKNOWN es la de un número sin suficientes envíos recientes: no es una alerta. */
export function calidadPermiteEnviar(calidad: CalidadNumero): boolean {
  return calidad === 'GREEN' || calidad === 'UNKNOWN';
}

export function leerCalidad(cuerpo: unknown): CalidadNumero | null {
  const valor = (cuerpo as { quality_rating?: unknown } | null)?.quality_rating;
  return typeof valor === 'string' && CALIDADES.has(valor)
    ? (valor as CalidadNumero)
    : null;
}

/** null si no se pudo leer (sin credenciales o Meta no respondió). */
export async function consultarCalidadNumero(
  version: string,
  numeroId: string,
  token: string,
): Promise<CalidadNumero | null> {
  try {
    const res = await fetch(
      `https://graph.facebook.com/${version}/${numeroId}?fields=quality_rating`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!res.ok) return null;
    return leerCalidad(await res.json());
  } catch {
    return null;
  }
}

export function textoPausaCalidad(calidad: CalidadNumero): string {
  const color = calidad === 'RED' ? 'roja' : 'amarilla';
  return `La calidad del número del bot (320) en Meta bajó a ${color}. La reactivación de clientes del sitio viejo se pausó sola para no dañar el número. Se vuelve a encender con reactivacion_activa = true en la tabla configuracion.`;
}
