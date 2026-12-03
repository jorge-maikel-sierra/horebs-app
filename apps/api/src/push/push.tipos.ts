export interface SuscripcionPushInput {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export interface ClavesPush {
  publica: string;
  privada: string;
}

/** Lo que recibe el service worker del panel (`public/sw-avisos.js`). */
export interface AvisoPush {
  titulo: string;
  cuerpo: string;
  etiqueta: string;
  url: string;
}
