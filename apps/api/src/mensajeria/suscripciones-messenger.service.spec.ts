import { SuscripcionesMessengerService } from './suscripciones-messenger.service';

const AHORA = new Date('2026-12-04T18:00:00-05:00');

interface Escenario {
  activo?: boolean;
  fila?: unknown;
  activas?: unknown[];
}

/** Supabase de juguete: configuracion, la fila del PSID y la lista de activas. */
function crearSupabase(e: Escenario) {
  const upserts: unknown[] = [];
  const updates: unknown[] = [];
  const consulta = (tabla: string) => {
    const q: Record<string, unknown> = {};
    const yo = () => q;
    q.select = yo;
    q.eq = yo;
    q.upsert = (fila: unknown) => {
      upserts.push(fila);
      return Promise.resolve({ error: null });
    };
    q.update = (fila: unknown) => {
      updates.push(fila);
      return { eq: () => Promise.resolve({ error: null }) };
    };
    q.maybeSingle = () =>
      Promise.resolve(
        tabla === 'configuracion'
          ? { data: { valor: e.activo ? 'true' : 'false' } }
          : { data: e.fila ?? null },
      );
    q.returns = () => Promise.resolve({ data: e.activas ?? [] });
    return q;
  };
  return {
    supabase: { getClient: () => ({ from: consulta }) },
    upserts,
    updates,
  };
}

const CONFIG_COMPLETA: Record<string, string> = {
  MESSENGER_PAGE_ACCESS_TOKEN: 'page-token',
  MESSENGER_PAGE_ID: 'page-1',
  META_MARKETING_CUENTA_PUBLICITARIA: 'act_123',
  META_MARKETING_CAMPANA_ID: 'camp-1',
  META_MARKETING_TOKEN: 'mkt-token',
};

function crear(e: Escenario = {}, config = CONFIG_COMPLETA) {
  const { supabase, upserts, updates } = crearSupabase(e);
  const metaGraph = { enviarBotones: jest.fn().mockResolvedValue(undefined) };
  const servicio = new SuscripcionesMessengerService(
    { get: (k: string) => new Map(Object.entries(config)).get(k) } as never,
    supabase as never,
    metaGraph as never,
  );
  return { servicio, upserts, updates, metaGraph };
}

let fetchMock: jest.Mock;

beforeEach(() => {
  fetchMock = jest.fn().mockResolvedValue({
    ok: true,
    json: () => Promise.resolve({}),
    text: () => Promise.resolve(''),
  });
  global.fetch = fetchMock;
});

interface Llamada {
  url: string;
  init: { body: string; headers: Record<string, string> };
}

function primeraLlamada(): Llamada {
  const [url, init] = fetchMock.mock.calls[0] as [string, Llamada['init']];
  return { url, init };
}

function cuerpoEnviado(): Record<string, unknown> {
  return JSON.parse(primeraLlamada().init.body) as Record<string, unknown>;
}

describe('SuscripcionesMessengerService', () => {
  describe('pedirSuscripcion', () => {
    it('con el interruptor apagado no pide nada', async () => {
      const { servicio, upserts } = crear({ activo: false });
      await expect(servicio.pedirSuscripcion('psid-1', AHORA)).resolves.toBe(
        false,
      );
      expect(fetchMock).not.toHaveBeenCalled();
      expect(upserts).toEqual([]);
    });

    it('encendido y sin pedir antes: guarda la fecha y manda la tarjeta a la página', async () => {
      const { servicio, upserts } = crear({ activo: true });
      await expect(servicio.pedirSuscripcion('psid-1', AHORA)).resolves.toBe(
        true,
      );
      expect(upserts).toEqual([
        expect.objectContaining({
          psid: 'psid-1',
          estado: 'pendiente',
          solicitada_en: AHORA.toISOString(),
        }),
      ]);
      expect(primeraLlamada().url).toMatch(/\/page-1\/messages$/);
      expect(cuerpoEnviado()).toMatchObject({
        recipient: { id: 'psid-1' },
        message: {
          attachment: { payload: { template_type: 'notification_messages' } },
        },
      });
    });

    it('a quien ya está suscrito no se le vuelve a pedir', async () => {
      const { servicio } = crear({
        activo: true,
        fila: { estado: 'activa', solicitada_en: null },
      });
      await expect(servicio.pedirSuscripcion('psid-1', AHORA)).resolves.toBe(
        false,
      );
      expect(fetchMock).not.toHaveBeenCalled();
    });
  });

  describe('webhook', () => {
    it('guarda el token de una suscripción nueva', async () => {
      const { servicio, upserts } = crear();
      await servicio.guardarOptin({
        psid: 'psid-1',
        estado: 'activa',
        token: 'tok-1',
        expira: null,
      });
      expect(upserts).toEqual([
        expect.objectContaining({
          psid: 'psid-1',
          estado: 'activa',
          token: 'tok-1',
        }),
      ]);
    });

    it('una baja sin token conserva el token guardado (no lo borra)', async () => {
      const { servicio, upserts } = crear();
      await servicio.guardarOptin({
        psid: 'psid-1',
        estado: 'detenida',
        token: null,
        expira: null,
      });
      expect(upserts[0]).not.toHaveProperty('token');
      expect(upserts[0]).toMatchObject({ estado: 'detenida' });
    });
  });

  describe('suscritosParaEnviar', () => {
    const activas = [
      { psid: 'psid-1', estado: 'activa', token: 'tok-1', token_expira: null },
      {
        psid: 'psid-2',
        estado: 'activa',
        token: 'tok-2',
        token_expira: '2026-01-01T00:00:00Z',
      },
    ];

    it('solo los tokens vigentes', async () => {
      const { servicio } = crear({ activo: true, activas });
      await expect(servicio.suscritosParaEnviar(AHORA)).resolves.toEqual(
        new Map([['psid-1', 'tok-1']]),
      );
    });

    it('sin cuenta publicitaria, campaña o token de marketing: nadie', async () => {
      const { servicio } = crear(
        { activo: true, activas },
        { ...CONFIG_COMPLETA, META_MARKETING_CAMPANA_ID: '' },
      );
      await expect(servicio.suscritosParaEnviar(AHORA)).resolves.toEqual(
        new Map(),
      );
    });

    it('con el interruptor apagado: nadie', async () => {
      const { servicio } = crear({ activo: false, activas });
      await expect(servicio.suscritosParaEnviar(AHORA)).resolves.toEqual(
        new Map(),
      );
    });
  });

  describe('enviarLoMismo', () => {
    const items = [
      {
        varianteId: 'v-1',
        productoNombre: 'Pizza Hawaiana',
        varianteNombre: 'Mediana',
        conTamanos: true,
        cantidad: 1,
        precio: 35000,
      },
    ];

    it('sin token va por la ventana de 24 h con respuestas rápidas', async () => {
      const { servicio, metaGraph } = crear();
      await servicio.enviarLoMismo(
        { psid: 'psid-1', token: null },
        'texto',
        items,
      );
      expect(metaGraph.enviarBotones).toHaveBeenCalledWith(
        'messenger',
        'psid-1',
        'texto',
        expect.any(Array),
      );
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('con token va a la cuenta publicitaria con la campaña y marca el envío', async () => {
      const { servicio, metaGraph, updates } = crear();
      await servicio.enviarLoMismo(
        { psid: 'psid-1', token: 'tok-1' },
        'texto',
        items,
      );
      expect(metaGraph.enviarBotones).not.toHaveBeenCalled();
      expect(primeraLlamada().url).toMatch(/\/act_123\/messages$/);
      expect(primeraLlamada().init.headers.Authorization).toBe(
        'Bearer mkt-token',
      );
      expect(cuerpoEnviado()).toMatchObject({
        message_id: 'camp-1',
        messenger_delivery_data: { subscription_token: 'tok-1' },
      });
      expect(updates).toHaveLength(1);
      expect(updates[0]).toHaveProperty('ultimo_envio');
    });

    it('si Meta lo rechaza, el error sube para que la reserva quede en error', async () => {
      fetchMock.mockResolvedValue({
        ok: false,
        status: 400,
        text: () => Promise.resolve('WEEKLY_MM_LOAD_CAP_REACHED'),
      });
      const { servicio } = crear();
      await expect(
        servicio.enviarLoMismo({ psid: 'psid-1', token: 'tok-1' }, 't', items),
      ).rejects.toThrow('WEEKLY_MM_LOAD_CAP_REACHED');
    });
  });

  describe('sincronizarTokens', () => {
    it('guarda los tokens de la página y respeta las bajas', async () => {
      fetchMock.mockResolvedValue({
        ok: true,
        json: () =>
          Promise.resolve({
            data: [
              { recipient_id: 'psid-1', notification_messages_token: 'tok-1' },
              { recipient_id: 'psid-2' },
            ],
          }),
      });
      const { servicio, upserts } = crear();
      await expect(servicio.sincronizarTokens()).resolves.toBe(1);
      expect(upserts).toEqual([
        expect.objectContaining({ psid: 'psid-1', token: 'tok-1' }),
      ]);

      const conBaja = crear({ fila: { estado: 'detenida' } });
      await expect(conBaja.servicio.sincronizarTokens()).resolves.toBe(0);
      expect(conBaja.upserts).toEqual([]);
    });
  });
});
