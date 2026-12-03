/**
 * Suscripción push de este equipo: con ella los mensajes del chat avisan aunque
 * el panel esté cerrado o la tablet bloqueada.
 */
import { adminFetch } from '@/lib/admin-fetch';

const RUTA_SW = '/sw-avisos.js';
const RUTA_SUSCRIPCIONES = '/admin/push/suscripciones';

let activo = false;

export function pushActivo(): boolean {
  return activo;
}

function disponible(): boolean {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window;
}

function aBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  const binario = atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='));
  return Uint8Array.from(binario, (c) => c.charCodeAt(0));
}

async function suscripcionDe(registro: ServiceWorkerRegistration): Promise<PushSubscription> {
  const existente = await registro.pushManager.getSubscription();
  if (existente) return existente;
  const res = await adminFetch('/admin/push/clave');
  if (!res.ok) throw new Error('Sin clave push.');
  const { publica } = (await res.json()) as { publica: string };
  return registro.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: aBytes(publica),
  });
}

/** Con el permiso ya concedido, deja este equipo suscrito. Se puede repetir sin problema. */
export async function sincronizarPush(): Promise<boolean> {
  if (!disponible() || Notification.permission !== 'granted') return false;
  try {
    await navigator.serviceWorker.register(RUTA_SW);
    const suscripcion = await suscripcionDe(await navigator.serviceWorker.ready);
    const { endpoint, keys } = suscripcion.toJSON();
    const res = await adminFetch(RUTA_SUSCRIPCIONES, {
      method: 'PUT',
      body: JSON.stringify({ endpoint, p256dh: keys?.p256dh, auth: keys?.auth }),
    });
    activo = res.ok;
  } catch {
    // Sin push quedan los avisos con el panel abierto.
    activo = false;
  }
  return activo;
}

/** Al cerrar sesión: un equipo sin sesión no debe seguir recibiendo mensajes de clientes. */
export async function quitarPush(): Promise<void> {
  if (!disponible()) return;
  try {
    const registro = await navigator.serviceWorker.getRegistration(RUTA_SW);
    const suscripcion = await registro?.pushManager.getSubscription();
    if (!suscripcion) return;
    await adminFetch(RUTA_SUSCRIPCIONES, {
      method: 'DELETE',
      body: JSON.stringify({ endpoint: suscripcion.endpoint }),
    });
    await suscripcion.unsubscribe();
    activo = false;
  } catch {
    // Cerrar sesión no puede fallar por esto.
  }
}
