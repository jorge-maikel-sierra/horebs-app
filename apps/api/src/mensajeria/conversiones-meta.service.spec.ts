/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-argument, @typescript-eslint/require-await, @typescript-eslint/no-unsafe-return -- mocks de jest y fetch */
import {
  ConversionesMetaService,
  waIdColombia,
} from './conversiones-meta.service';
import { claveCtwa } from './conversiones-whatsapp';

type Fila = { evento: string; referencia_id: string };

function crearServicio(
  opciones: {
    configurado?: boolean;
    ctwa?: { id: string; ctwaClid: string; capturadoEn: string | null } | null;
  } = {},
) {
  const {
    configurado = true,
    ctwa = {
      id: 'conv-1',
      ctwaClid: 'CLID-123',
      capturadoEn: new Date().toISOString(),
    },
  } = opciones;
  const claves: Fila[] = [];
  let ultimoDelete: Fila | null = null;

  const tabla = {
    insert: jest.fn(async (fila: Fila) => {
      const existe = claves.some(
        (c) =>
          c.evento === fila.evento && c.referencia_id === fila.referencia_id,
      );
      if (existe) return { error: { code: '23505' } };
      claves.push(fila);
      return { error: null };
    }),
    delete: jest.fn(() => ({
      eq: (_c1: string, evento: string) => ({
        eq: async (_c2: string, referencia: string) => {
          ultimoDelete = { evento, referencia_id: referencia };
          const i = claves.findIndex(
            (c) => c.evento === evento && c.referencia_id === referencia,
          );
          if (i >= 0) claves.splice(i, 1);
          return { error: null };
        },
      }),
    })),
  };
  const supabase = { getClient: () => ({ from: () => tabla }) };
  const conversaciones = { obtenerCtwa: jest.fn().mockResolvedValue(ctwa) };
  const social = { avisarConversacion: jest.fn(), avisarPedido: jest.fn() };
  const valores = new Map(
    configurado
      ? Object.entries({
          META_CAPI_ACCESS_TOKEN: 'tok',
          META_DATASET_ID: 'ds-1',
          WHATSAPP_BUSINESS_ACCOUNT_ID: 'waba-1',
        })
      : [],
  );
  const config = { get: (k: string) => valores.get(k) };

  const servicio = new ConversionesMetaService(
    config as never,
    supabase as never,
    conversaciones as never,
    social as never,
  );
  return {
    servicio,
    conversaciones,
    social,
    claves,
    getUltimoDelete: () => ultimoDelete,
  };
}

describe('waIdColombia', () => {
  it('agrega el indicativo 57 a un teléfono local de 10 dígitos', () => {
    expect(waIdColombia('3157861208')).toBe('573157861208');
  });
  it('acepta formatos con espacios, + y prefijo de país', () => {
    expect(waIdColombia('+57 315 786 1208')).toBe('573157861208');
  });
  it('devuelve null si no hay teléfono utilizable', () => {
    expect(waIdColombia(null)).toBeNull();
    expect(waIdColombia('12345')).toBeNull();
  });
});

describe('ConversionesMetaService', () => {
  let fetchMock: jest.Mock;

  beforeEach(() => {
    fetchMock = jest.fn().mockResolvedValue({ ok: true, text: async () => '' });
    global.fetch = fetchMock as never;
  });

  it('envía Purchase con ctwa_clid, WABA, valor y moneda a business_messaging', async () => {
    const { servicio, conversaciones } = crearServicio();
    await servicio.notificarCompra({
      telefono: '3157861208',
      pedidoId: 'ped-1',
      total: 45000,
    });

    expect(conversaciones.obtenerCtwa).toHaveBeenCalledWith(
      'whatsapp',
      '573157861208',
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://graph.facebook.com/v21.0/ds-1/events');
    expect(init.headers.Authorization).toBe('Bearer tok');
    const evento = JSON.parse(init.body).data[0];
    expect(evento).toMatchObject({
      event_name: 'Purchase',
      action_source: 'business_messaging',
      messaging_channel: 'whatsapp',
      user_data: {
        whatsapp_business_account_id: 'waba-1',
        ctwa_clid: 'CLID-123',
      },
      custom_data: { currency: 'COP', value: 45000 },
    });
  });

  it('no manda el mismo pedido dos veces (Meta no deduplica)', async () => {
    const { servicio } = crearServicio();
    await servicio.notificarCompra({
      telefono: '3157861208',
      pedidoId: 'ped-1',
      total: 1000,
    });
    await servicio.notificarCompra({
      telefono: '3157861208',
      pedidoId: 'ped-1',
      total: 1000,
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('no envía nada si la conversación no vino de un anuncio', async () => {
    const { servicio } = crearServicio({ ctwa: null });
    const porAnuncio = await servicio.notificarCompra({
      telefono: '3157861208',
      pedidoId: 'ped-1',
      total: 1000,
    });
    expect(porAnuncio).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('LeadSubmitted no lleva custom_data; Messenger va por la vía social', async () => {
    const { servicio, social } = crearServicio();
    await servicio.notificarLead('messenger', 'psid-1');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(social.avisarConversacion).toHaveBeenCalledWith(
      'LeadSubmitted',
      'messenger',
      'psid-1',
    );

    await servicio.notificarLead('whatsapp', '573157861208');
    const evento = JSON.parse(fetchMock.mock.calls[0][1].body).data[0];
    expect(evento.event_name).toBe('LeadSubmitted');
    expect(evento.custom_data).toBeUndefined();
  });

  it('si Meta rechaza el evento, no lanza y libera la clave para reintentar', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 400,
      text: async () => 'bad',
    });
    const { servicio, claves, getUltimoDelete } = crearServicio();

    await expect(
      servicio.notificarCompra({
        telefono: '3157861208',
        pedidoId: 'ped-1',
        total: 1000,
      }),
    ).resolves.toBe(true);
    expect(getUltimoDelete()).toEqual({
      evento: 'Purchase',
      referencia_id: 'ped-1',
    });
    expect(claves).toHaveLength(0);

    await servicio.notificarCompra({
      telefono: '3157861208',
      pedidoId: 'ped-1',
      total: 1000,
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('un ctwa_clid de más de 7 días ya no cuenta: la compra va por el teléfono', async () => {
    const hace8Dias = new Date(Date.now() - 8 * 86_400_000).toISOString();
    const { servicio } = crearServicio({
      ctwa: { id: 'conv-1', ctwaClid: 'CLID-VIEJO', capturadoEn: hace8Dias },
    });
    const porAnuncio = await servicio.notificarCompra({
      telefono: '3157861208',
      pedidoId: 'ped-1',
      total: 1000,
    });
    expect(porAnuncio).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('WhatsApp manda los pasos del embudo una vez por clic de anuncio', async () => {
    const { servicio, claves } = crearServicio();
    await servicio.notificarConversacion(
      'ViewContent',
      'whatsapp',
      '573157861208',
    );
    await servicio.notificarConversacion(
      'ViewContent',
      'whatsapp',
      '573157861208',
    );
    await servicio.notificarConversacion(
      'AddToCart',
      'whatsapp',
      '573157861208',
    );

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const eventos = fetchMock.mock.calls.map(
      (c) => JSON.parse(c[1].body).data[0],
    );
    expect(eventos.map((e) => e.event_name)).toEqual([
      'ViewContent',
      'AddToCart',
    ]);
    expect(eventos[0].user_data.ctwa_clid).toBe('CLID-123');
    expect(eventos[0].custom_data).toBeUndefined();
    expect(claves[0].referencia_id).toBe(claveCtwa('CLID-123'));
  });

  it('el embudo de WhatsApp no sale si el cliente no llegó por un anuncio', async () => {
    const { servicio } = crearServicio({ ctwa: null });
    await servicio.notificarConversacion(
      'AddToCart',
      'whatsapp',
      '573157861208',
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('OrderCreated de WhatsApp lleva el valor del pedido; Messenger va por la vía social', async () => {
    const { servicio, social } = crearServicio();
    const pedido = {
      canal: 'whatsapp',
      identificadorExterno: '573157861208',
      pedidoId: 'ped-9',
      total: 45000,
    };
    await servicio.notificarPedido('OrderCreated', pedido);
    const evento = JSON.parse(fetchMock.mock.calls[0][1].body).data[0];
    expect(evento).toMatchObject({
      event_name: 'OrderCreated',
      custom_data: { currency: 'COP', value: 45000 },
    });

    await servicio.notificarPedido('OrderCreated', {
      ...pedido,
      canal: 'messenger',
    });
    expect(social.avisarPedido).toHaveBeenCalledWith(
      'OrderCreated',
      expect.objectContaining({ canal: 'messenger' }),
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('sin configuración completa queda apagado y no llama a Meta', async () => {
    const { servicio, conversaciones } = crearServicio({ configurado: false });
    await servicio.notificarCompra({
      telefono: '3157861208',
      pedidoId: 'ped-1',
      total: 1000,
    });
    expect(conversaciones.obtenerCtwa).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
