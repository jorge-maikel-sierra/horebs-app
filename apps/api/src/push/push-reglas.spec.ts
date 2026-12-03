import { validarObjeto } from '../common/validacion';
import type { ConversacionCompleta } from '../mensajeria/conversaciones.tipos';
import { ESQUEMA_BAJA_PUSH, ESQUEMA_SUSCRIPCION_PUSH } from './esquemas';
import { avisoDeMensaje, esEndpointPush } from './push-reglas';

const CONVERSACION = {
  id: 'cv-1',
  canal: 'whatsapp',
  identificador_externo: '573000000000',
  estado: 'bot',
} as ConversacionCompleta;

describe('esEndpointPush', () => {
  it.each([
    'https://fcm.googleapis.com/fcm/send/abc',
    'https://web.push.apple.com/abc',
    'https://updates.push.services.mozilla.com/wpush/v2/abc',
    'https://db5p.notify.windows.com/w/?token=abc',
  ])('acepta %s', (url) => expect(esEndpointPush(url)).toBe(true));

  it.each([
    'http://fcm.googleapis.com/x',
    'https://localhost/x',
    'https://fcm.googleapis.com.atacante.com/x',
    'https://falsopush.apple.com.co/x',
    'no es url',
  ])('rechaza %s', (url) => expect(esEndpointPush(url)).toBe(false));
});

describe('avisoDeMensaje', () => {
  it('nombra al cliente y abre los chats', () => {
    expect(avisoDeMensaje(CONVERSACION, 'hola')).toEqual({
      titulo: '+573000000000 · WhatsApp',
      cuerpo: 'hola',
      etiqueta: 'chat-cv-1',
      url: '/admin/seguimiento',
    });
  });

  it('un chat derivado pide atención y no muestra ids de redes', () => {
    const aviso = avisoDeMensaje(
      { ...CONVERSACION, canal: 'instagram', estado: 'derivado' },
      'x'.repeat(300),
    );
    expect(aviso.titulo).toBe('Atender: Cliente de Instagram (Instagram)');
    expect(aviso.cuerpo).toHaveLength(140);
  });
});

describe('esquemas push', () => {
  const valida = { endpoint: 'https://x', p256dh: 'a', auth: 'b' };

  it('suscripción: válida, incompleta y con campo desconocido', () => {
    const errores = (v: unknown) =>
      validarObjeto(ESQUEMA_SUSCRIPCION_PUSH, v, true).length;
    expect(errores(valida)).toBe(0);
    expect(errores({ endpoint: 'https://x' })).toBeGreaterThan(0);
    expect(errores({ ...valida, otro: 1 })).toBeGreaterThan(0);
  });

  it('baja: válida, vacía y con campo desconocido', () => {
    const errores = (v: unknown) =>
      validarObjeto(ESQUEMA_BAJA_PUSH, v, true).length;
    expect(errores({ endpoint: 'https://x' })).toBe(0);
    expect(errores({})).toBeGreaterThan(0);
    expect(errores({ endpoint: 'https://x', otro: 1 })).toBeGreaterThan(0);
  });
});
