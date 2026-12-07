import { RecompraHabitualMessengerService } from './recompra-habitual-messenger.service';

const AHORA = new Date('2026-12-04T18:30:00-05:00');
const CHAT = {
  id: 'conv-1',
  identificador_externo: 'psid-1',
  ultima_interaccion: new Date('2026-12-04T13:00:00-05:00').toISOString(),
};
const VIERNES = ['2026-11-06', '2026-11-13', '2026-11-20'].map((d) => ({
  created_at: new Date(`${d}T19:00:00-05:00`).toISOString(),
}));

interface Escenario {
  chats?: unknown[];
  ultimo?: unknown;
  pedidos?: unknown[];
  enviadoPorWhatsapp?: number;
  insercion?: { data: unknown; error: unknown };
}

/** Un cliente de Supabase de juguete: cada consulta resuelve según la tabla y lo que se pidió. */
function crearSupabase(e: Escenario) {
  const inserciones: unknown[] = [];
  const actualizaciones: unknown[] = [];
  const consulta = (tabla: string) => {
    const estado = { tabla, cuenta: false, insert: false, cliente: false };
    const resultado = (): unknown => {
      if (tabla === 'conversaciones_bot') return { data: e.chats ?? [CHAT] };
      if (tabla === 'pedidos') {
        return estado.cliente
          ? { data: e.pedidos ?? VIERNES }
          : {
              data: e.ultimo ?? {
                cliente_id: 'cli-1',
                items_pedido: [{ variante_id: 'v-1', cantidad: 2 }],
              },
            };
      }
      if (estado.cuenta) return { count: e.enviadoPorWhatsapp ?? 0 };
      if (estado.insert) return e.insercion ?? { data: { id: 'env-1' } };
      return { error: null };
    };
    const q: Record<string, unknown> = {};
    const encadenar = () => q;
    q.neq = encadenar;
    q.gte = encadenar;
    q.order = encadenar;
    q.limit = encadenar;
    q.in = encadenar;
    q.select = (_c: string, op?: { count?: string }) => {
      if (op?.count) estado.cuenta = true;
      return q;
    };
    q.eq = (col: string) => {
      if (col === 'cliente_id') estado.cliente = true;
      return q;
    };
    q.insert = (fila: unknown) => {
      estado.insert = true;
      inserciones.push(fila);
      return q;
    };
    q.update = (fila: unknown) => {
      actualizaciones.push(fila);
      return q;
    };
    q.returns = () => Promise.resolve(resultado());
    q.maybeSingle = () => Promise.resolve(resultado());
    q.then = (ok: (v: unknown) => unknown) =>
      Promise.resolve(resultado()).then(ok);
    return q;
  };
  return {
    supabase: { getClient: () => ({ from: consulta }) },
    inserciones,
    actualizaciones,
  };
}

function crearServicio(
  e: Escenario = {},
  disponibles = 1,
  suscritos = new Map<string, string>(),
) {
  const { supabase, inserciones, actualizaciones } = crearSupabase(e);
  const catalog = {
    resolverCarrito: () =>
      Promise.resolve({
        disponibles: Array.from({ length: disponibles }, () => ({
          varianteId: 'v-1',
          productoNombre: 'Pizza Hawaiana',
          varianteNombre: 'Mediana',
          conTamanos: true,
          cantidad: 2,
          precio: 35000,
        })),
        noDisponibles: 0,
      }),
  };
  const conversaciones = { registrarMensaje: jest.fn() };
  const suscripciones = {
    suscritosParaEnviar: jest.fn().mockResolvedValue(suscritos),
    enviarLoMismo: jest.fn(),
  };
  const servicio = new RecompraHabitualMessengerService(
    supabase as never,
    catalog as never,
    conversaciones as never,
    suscripciones as never,
  );
  return {
    servicio,
    suscripciones,
    conversaciones,
    inserciones,
    actualizaciones,
  };
}

describe('RecompraHabitualMessengerService', () => {
  it('su día y con la ventana abierta: "¿lo mismo de siempre?" al PSID con el botón de repetir', async () => {
    const {
      servicio,
      suscripciones,
      conversaciones,
      inserciones,
      actualizaciones,
    } = crearServicio();

    await expect(servicio.enviarPendientes(AHORA)).resolves.toBe(1);

    expect(inserciones).toEqual([
      expect.objectContaining({
        clave: 'habitual-ms:cli-1:2026-12-04',
        telefono: 'psid-1',
        cliente_id: 'cli-1',
      }),
    ]);
    expect(suscripciones.enviarLoMismo).toHaveBeenCalledWith(
      { psid: 'psid-1', token: null },
      expect.stringContaining('lo mismo de siempre'),
      [expect.objectContaining({ varianteId: 'v-1' })],
    );
    expect(actualizaciones).toEqual([{ estado: 'enviado', error: null }]);
    expect(conversaciones.registrarMensaje).toHaveBeenCalledWith(
      'conv-1',
      'saliente_bot',
      expect.stringContaining('lo mismo de siempre'),
    );
  });

  it('si ese día ya le salió la plantilla de WhatsApp, no se repite por Messenger', async () => {
    const { servicio, suscripciones } = crearServicio({
      enviadoPorWhatsapp: 1,
    });
    await expect(servicio.enviarPendientes(AHORA)).resolves.toBe(0);
    expect(suscripciones.enviarLoMismo).not.toHaveBeenCalled();
  });

  it('otra corrida que ya reservó la clave gana: no se duplica', async () => {
    const { servicio, suscripciones } = crearServicio({
      insercion: { data: null, error: { code: '23505', message: 'dup' } },
    });
    await expect(servicio.enviarPendientes(AHORA)).resolves.toBe(0);
    expect(suscripciones.enviarLoMismo).not.toHaveBeenCalled();
  });

  it('un chat sin pedidos ligados a un cliente no recibe nada', async () => {
    const { servicio, suscripciones } = crearServicio({
      ultimo: { cliente_id: null, items_pedido: [] },
    });
    await expect(servicio.enviarPendientes(AHORA)).resolves.toBe(0);
    expect(suscripciones.enviarLoMismo).not.toHaveBeenCalled();
  });

  it('si nada de su último pedido sigue en el menú, no se ofrece', async () => {
    const { servicio, suscripciones } = crearServicio({}, 0);
    await expect(servicio.enviarPendientes(AHORA)).resolves.toBe(0);
    expect(suscripciones.enviarLoMismo).not.toHaveBeenCalled();
  });

  it('si Meta rechaza el envío, la reserva queda en error', async () => {
    const { servicio, suscripciones, actualizaciones } = crearServicio();
    suscripciones.enviarLoMismo.mockRejectedValue(
      new Error('fuera de ventana'),
    );
    await expect(servicio.enviarPendientes(AHORA)).resolves.toBe(0);
    expect(actualizaciones).toEqual([
      { estado: 'error', error: 'fuera de ventana' },
    ]);
  });

  describe('con mensajes de marketing', () => {
    const CERRADO = {
      ...CHAT,
      ultima_interaccion: new Date('2026-11-27T19:00:00-05:00').toISOString(),
    };

    it('ventana cerrada pero suscrito: sale como mensaje de marketing con su token', async () => {
      const { servicio, suscripciones } = crearServicio(
        { chats: [CERRADO] },
        1,
        new Map([['psid-1', 'tok-1']]),
      );
      await expect(servicio.enviarPendientes(AHORA)).resolves.toBe(1);
      expect(suscripciones.enviarLoMismo).toHaveBeenCalledWith(
        { psid: 'psid-1', token: 'tok-1' },
        expect.any(String),
        expect.any(Array),
      );
    });

    it('ventana abierta y suscrito: va por la ventana, que no se cobra', async () => {
      const { servicio, suscripciones } = crearServicio(
        {},
        1,
        new Map([['psid-1', 'tok-1']]),
      );
      await expect(servicio.enviarPendientes(AHORA)).resolves.toBe(1);
      expect(suscripciones.enviarLoMismo).toHaveBeenCalledTimes(1);
      expect(suscripciones.enviarLoMismo).toHaveBeenCalledWith(
        { psid: 'psid-1', token: null },
        expect.any(String),
        expect.any(Array),
      );
    });

    it('ventana cerrada y sin suscripción: no se le escribe', async () => {
      const { servicio, suscripciones } = crearServicio({ chats: [CERRADO] });
      await expect(servicio.enviarPendientes(AHORA)).resolves.toBe(0);
      expect(suscripciones.enviarLoMismo).not.toHaveBeenCalled();
    });
  });
});
