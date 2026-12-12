import type { ModuloId } from '@/lib/modulos';

export type IdCanal = 'chats' | 'resenas' | 'instagram';

export type RutaComunidad = {
  id: IdCanal;
  href: string;
  label: string;
  corto: string;
  modulo?: ModuloId;
  /** Lo que cuenta el número: se muestra al pasar el cursor. */
  pendiente: string;
  /** Urgente = un cliente o una reseña espera; Instagram es solo informativo. */
  urgente: boolean;
};

/** Las tres bandejas que atiende el equipo de comunidad, en orden de urgencia. */
export const RUTAS_COMUNIDAD: RutaComunidad[] = [
  {
    id: 'chats',
    href: '/admin/seguimiento',
    label: 'Chats del bot',
    corto: 'Chats',
    modulo: 'seguimiento',
    pendiente: 'clientes esperan al equipo',
    urgente: true,
  },
  {
    id: 'resenas',
    href: '/admin/resenas',
    label: 'Reseñas de Google',
    corto: 'Reseñas',
    pendiente: 'reseñas esperan aprobación',
    urgente: true,
  },
  {
    id: 'instagram',
    href: '/admin/comentarios',
    label: 'Instagram',
    corto: 'Instagram',
    pendiente: 'comentarios sin respuesta',
    urgente: false,
  },
];

export type Pendientes = Record<IdCanal, number>;

export const SIN_PENDIENTES: Pendientes = { chats: 0, resenas: 0, instagram: 0 };

export function canalDeRuta(pathname: string): IdCanal | null {
  const ruta = RUTAS_COMUNIDAD.find(
    (r) => pathname === r.href || pathname.startsWith(`${r.href}/`),
  );
  return ruta?.id ?? null;
}

/**
 * Hacia dónde sigue el trabajo: primero lo urgente que esté en otro canal,
 * luego lo informativo. Si el resto está al día devuelve null.
 */
export function siguientePendiente(
  actual: IdCanal | null,
  pendientes: Pendientes,
  disponibles: IdCanal[],
): RutaComunidad | null {
  const candidatas = RUTAS_COMUNIDAD.filter(
    (r) => r.id !== actual && disponibles.includes(r.id) && pendientes[r.id] > 0,
  );
  return candidatas.find((r) => r.urgente) ?? candidatas[0] ?? null;
}

/** Comentarios de primer nivel visibles que nadie ha respondido. */
export function contarSinRespuesta(
  publicaciones: { comentarios: { oculto: boolean; respuestas: unknown[] }[] }[],
): number {
  return publicaciones.reduce(
    (suma, p) =>
      suma + p.comentarios.filter((c) => !c.oculto && c.respuestas.length === 0).length,
    0,
  );
}

export const EVENTO_REFRESCAR_COMUNIDAD = 'horebs:comunidad-refrescar';

/** Las pantallas lo llaman tras publicar, descartar o responder. */
export function avisarCambioComunidad() {
  window.dispatchEvent(new Event(EVENTO_REFRESCAR_COMUNIDAD));
}
