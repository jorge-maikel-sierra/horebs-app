'use client';

import { useEffect, useState } from 'react';
import { estadoPermiso, pedirPermiso } from '@/lib/notificaciones-sistema';
import { sincronizarPush } from '@/lib/push';
import { desbloquearSonido, sonar, sonidoDesbloqueado } from '@/lib/sonido-panel';
import { sonidoPedidosActivo } from '@/lib/use-alertas-admin';
import { useAvisosChat } from '@/lib/use-avisos-chat';
import { useModulos } from '@/lib/use-modulos';

// Los que el navegador cuenta como gesto: en pantallas táctiles `pointerdown` no sirve.
const GESTOS = ['click', 'touchend', 'keydown'] as const;

/**
 * El navegador bloquea el audio en cada recarga hasta el primer gesto. Se
 * desbloquea callado con cualquier toque: no es un permiso y no se pide. Al
 * service worker se le responde si la página puede encargarse del sonido.
 */
function useSonidoDelPanel() {
  useEffect(() => {
    const desbloquear = () => void desbloquearSonido();
    const responder = (evento: MessageEvent) => {
      if (evento.data !== 'suena-la-pagina') return;
      evento.ports[0]?.postMessage(sonidoDesbloqueado() || !sonidoPedidosActivo());
    };
    GESTOS.forEach((g) => window.addEventListener(g, desbloquear));
    navigator.serviceWorker?.addEventListener('message', responder);
    navigator.serviceWorker?.startMessages();
    // Sin gesto también funciona si el navegador ya permite el sonido en este sitio.
    desbloquear();
    return () => {
      GESTOS.forEach((g) => window.removeEventListener(g, desbloquear));
      navigator.serviceWorker?.removeEventListener('message', responder);
    };
  }, []);
}

/** Permiso de notificaciones: se pide una sola vez y el navegador lo recuerda. */
function usePermisoAvisos() {
  const [permiso, setPermiso] = useState(estadoPermiso);

  useEffect(() => {
    if (permiso === 'granted') void sincronizarPush();
  }, [permiso]);

  async function activar() {
    // Las dos llamadas salen dentro del mismo toque: Safari lo exige.
    const permisoPedido = pedirPermiso();
    if ((await desbloquearSonido()) && sonidoPedidosActivo()) sonar('entrante');
    setPermiso(await permisoPedido);
  }

  return { permiso, activar };
}

/** iPhone y iPad solo dan notificaciones al panel instalado en la pantalla de inicio. */
function esAppleSinInstalar(permiso: string): boolean {
  if (permiso !== 'no-disponible') return false;
  const { userAgent, maxTouchPoints } = navigator;
  return /iPad|iPhone/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

function textoPendiente(permiso: string): string | null {
  if (permiso === 'default') return 'Activa los avisos para oír los mensajes del chat.';
  if (permiso === 'denied') {
    return 'Las notificaciones están bloqueadas: permítelas en los ajustes del navegador.';
  }
  if (esAppleSinInstalar(permiso)) {
    return 'Para recibir notificaciones: toca Compartir, «Añadir a pantalla de inicio» y abre el panel desde ese icono.';
  }
  return null;
}

/** Sonido y notificaciones de los chats del bot, con el pedido de permiso. */
export default function AvisosChat() {
  const { cargando, activo } = useModulos();
  const conChats = !cargando && activo('seguimiento');
  useAvisosChat(conChats);
  useSonidoDelPanel();
  const { permiso, activar } = usePermisoAvisos();
  const [descartado, setDescartado] = useState(false);
  const texto = textoPendiente(permiso);
  if (!conChats || descartado || !texto) return null;

  return (
    <div
      role="status"
      className="mx-4 mt-3 flex flex-wrap items-center gap-3 rounded-2xl border border-emerald-600/30 bg-white p-3 shadow-sm print:hidden dark:bg-zinc-900"
    >
      <p className="min-w-0 flex-1 basis-48 text-sm font-semibold text-zinc-900 dark:text-zinc-50">
        🔔 {texto}
      </p>
      {permiso === 'default' ? (
        <button
          type="button"
          onClick={() => void activar()}
          className="btn-press min-h-11 rounded-full bg-emerald-700 px-4 text-sm font-bold text-white"
        >
          Activar avisos
        </button>
      ) : null}
      <button
        type="button"
        onClick={() => setDescartado(true)}
        aria-label="Cerrar aviso"
        className="btn-press flex h-11 w-11 items-center justify-center rounded-full text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
      >
        ✕
      </button>
    </div>
  );
}
