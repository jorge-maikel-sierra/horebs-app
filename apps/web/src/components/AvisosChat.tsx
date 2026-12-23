'use client';

import { useEffect, useState } from 'react';
import { BOTON_REDONDO, BOTON_SECUNDARIO } from '@/components/formulario/estilos';
import Icono from '@/components/tienda/Icono';
import { estadoPermiso, pedirPermiso } from '@/lib/notificaciones-sistema';
import { sincronizarPush } from '@/lib/push';
import { desbloquearSonido, sonar, sonidoDesbloqueado } from '@/lib/sonido-panel';
import { sonidoPedidosActivo } from '@/lib/use-alertas-admin';
import { useAvisosChat } from '@/lib/use-avisos-chat';
import { useModulos } from '@/lib/use-modulos';
import { useRol } from '@/lib/use-rol';

// Los que el navegador cuenta como gesto: en pantallas táctiles `pointerdown` no sirve.
const GESTOS = ['click', 'touchend', 'keydown'] as const;

/**
 * El navegador bloquea el audio en cada recarga hasta el primer gesto. Se
 * desbloquea callado con cualquier toque: no es un permiso y no se pide. Al
 * service worker se le responde si la página puede encargarse del sonido.
 */
function useSonidoDelPanel(conChats: boolean) {
  useEffect(() => {
    // Sin chats la página no suena: que suene la notificación.
    if (!conChats) return;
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
  }, [conChats]);
}

/** Permiso de notificaciones: se pide una sola vez y el navegador lo recuerda. */
function usePermisoAvisos(conAvisos: boolean) {
  const [permiso, setPermiso] = useState(estadoPermiso);

  useEffect(() => {
    if (conAvisos && permiso === 'granted') void sincronizarPush();
  }, [conAvisos, permiso]);

  async function activar() {
    // Las dos llamadas salen dentro del mismo toque: Safari lo exige.
    const permisoPedido = pedirPermiso();
    if ((await desbloquearSonido()) && sonidoPedidosActivo()) sonar('entrante');
    setPermiso(await permisoPedido);
  }

  return { permiso, activar };
}

function textoPendiente(permiso: string, esDomiciliario: boolean): string | null {
  if (permiso === 'default') {
    return esDomiciliario
      ? 'Activa los avisos para enterarte cuando te asignen un domicilio.'
      : 'Activa los avisos para oír los mensajes del chat.';
  }
  if (permiso === 'denied') {
    return 'Las notificaciones están bloqueadas: permítelas en los ajustes del navegador.';
  }
  // En iPhone/iPad fuera del icono instalado no se muestra instrucción alguna: el
  // permiso ya se dio desde el icono y repetirla en cada página estorba (Jorge, 14 dic).
  return null;
}

/** Avisos de los chats del bot y de los domicilios asignados, con el pedido de permiso. */
export default function AvisosChat() {
  const { cargando, activo } = useModulos();
  const { rol } = useRol();
  // Los chats son de quien atiende clientes en línea: el API se los niega a los demás.
  const conChats =
    !cargando && (rol === 'admin' || rol === 'empleado') && activo('seguimiento');
  const esDomiciliario = rol === 'domiciliario';
  const conAvisos = conChats || esDomiciliario;
  useAvisosChat(conChats);
  useSonidoDelPanel(conChats);
  const { permiso, activar } = usePermisoAvisos(conAvisos);
  const [descartado, setDescartado] = useState(false);
  const texto = textoPendiente(permiso, esDomiciliario);
  if (!conAvisos || descartado || !texto) return null;

  return (
    <div
      role="status"
      className="mx-4 mt-3 flex flex-wrap items-center gap-3 rounded-tarjeta bg-superficie py-1.5 pr-1.5 pl-4 sm:mx-6 lg:mx-8 print:hidden"
    >
      <p className="min-w-0 flex-1 basis-48 py-1.5 text-apoyo text-tinta">{texto}</p>
      {permiso === 'default' ? (
        <button
          type="button"
          onClick={() => void activar()}
          className={BOTON_SECUNDARIO}
        >
          Activar avisos
        </button>
      ) : null}
      <button
        type="button"
        onClick={() => setDescartado(true)}
        aria-label="Cerrar aviso"
        className={BOTON_REDONDO}
      >
        <Icono nombre="cerrar" tamano={20} />
      </button>
    </div>
  );
}
