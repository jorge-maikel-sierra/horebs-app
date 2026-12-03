'use client';

import { useEffect, useState } from 'react';
import { estadoPermiso, pedirPermiso } from '@/lib/notificaciones-sistema';
import { desbloquearSonido, sonar, sonidoDesbloqueado } from '@/lib/sonido-panel';
import { sonidoPedidosActivo } from '@/lib/use-alertas-admin';
import { useAvisosChat } from '@/lib/use-avisos-chat';
import { useModulos } from '@/lib/use-modulos';

// Los que el navegador cuenta como gesto: en pantallas táctiles `pointerdown` no sirve.
const GESTOS = ['click', 'touchend', 'keydown'] as const;

/** Estado del sonido y del permiso; cualquier toque en el panel habilita el audio. */
function usePreparacionAvisos() {
  const [permiso, setPermiso] = useState(estadoPermiso);
  const [audioListo, setAudioListo] = useState(sonidoDesbloqueado);

  useEffect(() => {
    const desbloquear = () => void desbloquearSonido().then(setAudioListo);
    GESTOS.forEach((g) => window.addEventListener(g, desbloquear));
    // Sin gesto también funciona si el navegador ya permite el sonido en este sitio.
    desbloquear();
    return () => GESTOS.forEach((g) => window.removeEventListener(g, desbloquear));
  }, []);

  async function activar() {
    // Las dos llamadas salen dentro del mismo toque: Safari lo exige.
    const permisoPedido = pedirPermiso();
    const listo = await desbloquearSonido();
    setAudioListo(listo);
    if (listo && sonidoPedidosActivo()) sonar('entrante');
    setPermiso(await permisoPedido);
  }

  return { permiso, audioListo, activar };
}

function textoPendiente(permiso: string, audioListo: boolean): string | null {
  if (permiso === 'default') return 'Activa los avisos para oír los mensajes del chat.';
  if (!audioListo && sonidoPedidosActivo()) return 'Toca para activar el sonido de los mensajes.';
  if (permiso === 'denied') {
    return 'Las notificaciones están bloqueadas: permítelas en los ajustes del navegador.';
  }
  return null;
}

/** Sonido y notificaciones de los chats del bot, con el pedido de permiso. */
export default function AvisosChat() {
  const { cargando, activo } = useModulos();
  const conChats = !cargando && activo('seguimiento');
  useAvisosChat(conChats);
  const { permiso, audioListo, activar } = usePreparacionAvisos();
  const [descartado, setDescartado] = useState(false);
  const texto = textoPendiente(permiso, audioListo);
  if (!conChats || descartado || !texto) return null;

  return (
    <div
      role="status"
      className="mx-4 mt-3 flex flex-wrap items-center gap-3 rounded-2xl border border-emerald-600/30 bg-white p-3 shadow-sm print:hidden dark:bg-zinc-900"
    >
      <p className="min-w-0 flex-1 basis-48 text-sm font-semibold text-zinc-900 dark:text-zinc-50">
        🔔 {texto}
      </p>
      {permiso !== 'denied' || !audioListo ? (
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
