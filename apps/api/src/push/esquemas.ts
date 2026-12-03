import { Esquema, texto } from '../common/validacion';

const ENDPOINT = texto({ max: 1000 });

export const ESQUEMA_SUSCRIPCION_PUSH: Esquema = {
  endpoint: ENDPOINT,
  p256dh: texto({ max: 200 }),
  auth: texto({ max: 100 }),
};

export const ESQUEMA_BAJA_PUSH: Esquema = { endpoint: ENDPOINT };
