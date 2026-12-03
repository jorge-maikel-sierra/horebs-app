import type {
  CanalMensajeria,
  ConversacionCompleta,
} from '../mensajeria/conversaciones.tipos';
import type { AvisoPush } from './push.tipos';

const LARGO_CUERPO = 140;
const RUTA_CHATS = '/admin/seguimiento';

const NOMBRE_CANAL: Record<CanalMensajeria, string> = {
  whatsapp: 'WhatsApp',
  messenger: 'Messenger',
  instagram: 'Instagram',
};

// El API le hace POST a este endpoint: solo se aceptan los servicios push de
// los navegadores, nunca una URL cualquiera.
const SERVICIOS_PUSH = [
  'fcm.googleapis.com',
  'push.apple.com',
  'push.services.mozilla.com',
  'notify.windows.com',
];

export function esEndpointPush(endpoint: string): boolean {
  let url: URL;
  try {
    url = new URL(endpoint);
  } catch {
    return false;
  }
  return (
    url.protocol === 'https:' &&
    SERVICIOS_PUSH.some(
      (s) => url.hostname === s || url.hostname.endsWith(`.${s}`),
    )
  );
}

export function avisoDeMensaje(
  conversacion: ConversacionCompleta,
  texto: string,
): AvisoPush {
  const { canal, estado, id, identificador_externo } = conversacion;
  const nombre = new Map(Object.entries(NOMBRE_CANAL)).get(canal) ?? canal;
  const quien =
    canal === 'whatsapp' ? `+${identificador_externo}` : `Cliente de ${nombre}`;
  return {
    titulo:
      estado === 'derivado'
        ? `Atender: ${quien} (${nombre})`
        : `${quien} · ${nombre}`,
    cuerpo: texto.slice(0, LARGO_CUERPO),
    etiqueta: `chat-${id}`,
    url: RUTA_CHATS,
  };
}
