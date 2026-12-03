/**
 * Notificaciones del sistema (la barra del celular o la tablet). En Android
 * solo funcionan a través de un service worker; en iPhone/iPad, además, hay
 * que tener el panel agregado a la pantalla de inicio.
 */

export type EstadoPermiso = NotificationPermission | 'no-disponible';

const RUTA_SW = '/sw-avisos.js';

export function estadoPermiso(): EstadoPermiso {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'no-disponible';
  return Notification.permission;
}

export async function pedirPermiso(): Promise<EstadoPermiso> {
  if (estadoPermiso() === 'no-disponible') return 'no-disponible';
  const permiso = await Notification.requestPermission();
  if (permiso === 'granted') await registrar();
  return permiso;
}

async function registrar(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null;
  await navigator.serviceWorker.register(RUTA_SW);
  return navigator.serviceWorker.ready;
}

export async function notificar(
  aviso: { titulo: string; cuerpo: string; conversacionId: string },
  silenciosa: boolean,
): Promise<void> {
  if (estadoPermiso() !== 'granted') return;
  const opciones: NotificationOptions & { renotify: boolean } = {
    body: aviso.cuerpo,
    icon: '/logo-horebs.png',
    tag: `chat-${aviso.conversacionId}`,
    renotify: true,
    silent: silenciosa,
    data: { url: '/admin/seguimiento' },
  };
  try {
    const registro = await registrar();
    if (registro) await registro.showNotification(aviso.titulo, opciones);
    else new Notification(aviso.titulo, opciones);
  } catch {
    // Sin notificación del sistema quedan el sonido y el badge del menú.
  }
}
