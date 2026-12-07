import type { ItemCarritoResuelto } from '../catalog/catalog.service';
import {
  cuerpoMensajeMarketing,
  cuerpoSolicitudSuscripcion,
  fechaDeMeta,
  parsearOptins,
  puedePedirSuscripcion,
  subtituloLoMismo,
  TITULO_SUSCRIPCION,
  tokenVigente,
} from './marketing-messenger';

const AHORA = new Date('2026-12-04T18:00:00-05:00');
const DIA = 24 * 60 * 60 * 1000;

function optin(optin: Record<string, unknown>, pageId = 'page-1') {
  return {
    object: 'page',
    entry: [{ id: pageId, messaging: [{ sender: { id: 'psid-1' }, optin }] }],
  };
}

describe('parsearOptins', () => {
  it('una suscripción nueva trae el token y su vencimiento', () => {
    expect(
      parsearOptins(
        optin({
          type: 'notification_messages',
          notification_messages_token: 'tok-1',
          token_expiry_timestamp: 1798761600000,
        }),
        'page-1',
      ),
    ).toEqual([
      {
        psid: 'psid-1',
        estado: 'activa',
        token: 'tok-1',
        expira: new Date(1798761600000),
      },
    ]);
  });

  it('"STOP NOTIFICATIONS" es una baja; "RESUME NOTIFICATIONS" la reactiva', () => {
    const baja = parsearOptins(
      optin({
        type: 'notification_messages',
        notification_messages_status: 'STOP NOTIFICATIONS',
      }),
    );
    const vuelta = parsearOptins(
      optin({
        type: 'notification_messages',
        notification_messages_status: 'RESUME NOTIFICATIONS',
      }),
    );
    expect(baja[0]).toMatchObject({ estado: 'detenida', token: null });
    expect(vuelta[0]).toMatchObject({ estado: 'activa' });
  });

  it('ignora otros optin, otras páginas y los objetos de Instagram', () => {
    expect(parsearOptins(optin({ type: 'one_time_notif_req' }))).toEqual([]);
    expect(
      parsearOptins(
        optin({ type: 'notification_messages' }, 'otra-pagina'),
        'page-1',
      ),
    ).toEqual([]);
    expect(
      parsearOptins({
        ...optin({ type: 'notification_messages' }),
        object: 'instagram',
      }),
    ).toEqual([]);
  });

  it('un mensaje normal no es un optin', () => {
    expect(
      parsearOptins({
        object: 'page',
        entry: [{ messaging: [{ sender: { id: 'psid-1' } }] }],
      }),
    ).toEqual([]);
  });
});

describe('fechaDeMeta', () => {
  it('acepta segundos o milisegundos', () => {
    expect(fechaDeMeta(1798761600)).toEqual(new Date(1798761600000));
    expect(fechaDeMeta('1798761600000')).toEqual(new Date(1798761600000));
    expect(fechaDeMeta(undefined)).toBeNull();
    expect(fechaDeMeta('x')).toBeNull();
  });
});

describe('puedePedirSuscripcion', () => {
  it('a quien nunca se le pidió, sí', () => {
    expect(puedePedirSuscripcion(null, AHORA)).toBe(true);
  });

  it('a quien no aceptó, solo una vez por semana (límite de Meta)', () => {
    const hace = (dias: number) => ({
      estado: 'pendiente' as const,
      solicitada_en: new Date(AHORA.getTime() - dias * DIA).toISOString(),
    });
    expect(puedePedirSuscripcion(hace(6), AHORA)).toBe(false);
    expect(puedePedirSuscripcion(hace(7), AHORA)).toBe(true);
  });

  it('a quien ya está suscrito o se dio de baja, no', () => {
    expect(
      puedePedirSuscripcion({ estado: 'activa', solicitada_en: null }, AHORA),
    ).toBe(false);
    expect(
      puedePedirSuscripcion({ estado: 'detenida', solicitada_en: null }, AHORA),
    ).toBe(false);
  });
});

describe('tokenVigente', () => {
  const fila = {
    estado: 'activa' as const,
    token: 'tok',
    token_expira: null as string | null,
  };

  it('activa con token y sin vencer: sí', () => {
    expect(tokenVigente(fila, AHORA)).toBe(true);
    expect(
      tokenVigente(
        {
          ...fila,
          token_expira: new Date(AHORA.getTime() + DIA).toISOString(),
        },
        AHORA,
      ),
    ).toBe(true);
  });

  it('vencido, sin token o detenida: no', () => {
    expect(
      tokenVigente(
        { ...fila, token_expira: new Date(AHORA.getTime() - 1).toISOString() },
        AHORA,
      ),
    ).toBe(false);
    expect(tokenVigente({ ...fila, token: null }, AHORA)).toBe(false);
    expect(tokenVigente({ ...fila, estado: 'detenida' }, AHORA)).toBe(false);
  });
});

describe('cuerpos para Meta', () => {
  it('la solicitud usa la plantilla notification_messages con hora de Bogotá', () => {
    expect(cuerpoSolicitudSuscripcion('psid-1')).toMatchObject({
      recipient: { id: 'psid-1' },
      message: {
        attachment: {
          type: 'template',
          payload: {
            template_type: 'notification_messages',
            title: TITULO_SUSCRIPCION,
            notification_messages_timezone: 'America/Bogota',
          },
        },
      },
    });
    expect(TITULO_SUSCRIPCION.length).toBeLessThanOrEqual(65);
  });

  it('el mensaje de marketing va a la campaña con el token y botones postback', () => {
    const cuerpo = cuerpoMensajeMarketing({
      campanaId: 'camp-1',
      token: 'tok-1',
      titulo: 'Hola',
      subtitulo: 'Sub',
      botones: [{ id: 'ped:repetir', titulo: 'Sí, lo mismo' }],
    });
    expect(cuerpo).toMatchObject({
      message_id: 'camp-1',
      messenger_delivery_data: { subscription_token: 'tok-1' },
      message: {
        attachment: {
          payload: {
            template_type: 'generic',
            elements: [
              {
                title: 'Hola',
                subtitle: 'Sub',
                buttons: [
                  {
                    type: 'postback',
                    title: 'Sí, lo mismo',
                    payload: 'ped:repetir',
                  },
                ],
              },
            ],
          },
        },
      },
    });
  });
});

describe('subtituloLoMismo', () => {
  const item = (nombre: string): ItemCarritoResuelto => ({
    varianteId: 'v',
    productoNombre: nombre,
    varianteNombre: 'Mediana',
    conTamanos: true,
    cantidad: 2,
    precio: 35000,
  });

  it('lista y total', () => {
    expect(subtituloLoMismo([item('Pizza Hawaiana')])).toMatch(
      /^2x Pizza Hawaiana \(Mediana\) · \$70.000$/,
    );
  });

  it('nunca pasa de 80 caracteres y conserva el total', () => {
    const largo = subtituloLoMismo(
      ['Pizza Horebs Especial', 'Pizza Hawaiana', 'Pizza Pepperoni'].map(item),
    );
    expect(largo.length).toBeLessThanOrEqual(80);
    expect(largo).toContain('…');
    expect(largo).toMatch(/· \$210.000$/);
  });
});
