import type { PedidosConsultasService } from '../pedidos/pedidos-consultas.service';
import type { PushService } from '../push/push.service';
import type { SupabaseService } from '../supabase/supabase.service';
import type { AvisoEquipoService } from './aviso-equipo.service';
import {
  hayQueAvisar,
  minutosCallado,
  motivoMedioPedido,
  pushMedioPedido,
  tocaAvisarMedioPedido,
  ventanaMedioPedido,
  type CandidataMedioPedido,
} from './aviso-medio-pedido';
import { AvisoMedioPedidoService } from './aviso-medio-pedido.service';

// Jueves 3 dic 2026, 7:00 p.m. en Bogotá: local abierto.
const ABIERTO = new Date('2026-12-04T00:00:00.000Z');
// 3:00 p.m.: el bot toma reservas pero el equipo no está.
const RESERVAS = new Date('2026-12-03T20:00:00.000Z');

const CANDIDATA: CandidataMedioPedido = {
  id: 'cv-1',
  canal: 'whatsapp',
  identificador_externo: '573001112233',
  telefono: null,
  ultima_interaccion: '2026-12-03T23:47:00.000Z',
  origen_fuente: null,
  ultimo_origen_fuente: 'ad',
  checkout: { paso: 'direccion' },
  aviso_medio_pedido_en: null,
};

describe('aviso de pedido a medias (reglas)', () => {
  it('toma chats callados hace más de 10 minutos y menos de 2 horas', () => {
    expect(ventanaMedioPedido(ABIERTO)).toEqual({
      desde: '2026-12-03T22:00:00.000Z',
      hasta: '2026-12-03T23:50:00.000Z',
    });
  });

  it('solo avisa con el local abierto', () => {
    expect(tocaAvisarMedioPedido(ABIERTO)).toBe(true);
    expect(tocaAvisarMedioPedido(RESERVAS)).toBe(false);
  });

  it('reconoce el anuncio de WhatsApp (ad) y de Messenger (ADS), primer o último toque', () => {
    expect(hayQueAvisar(CANDIDATA, ABIERTO)).toBe(true);
    expect(
      hayQueAvisar(
        { ...CANDIDATA, ultimo_origen_fuente: null, origen_fuente: 'ADS' },
        ABIERTO,
      ),
    ).toBe(true);
  });

  it('no avisa de un chat que no vino de un anuncio', () => {
    expect(
      hayQueAvisar(
        { ...CANDIDATA, ultimo_origen_fuente: null, origen_fuente: null },
        ABIERTO,
      ),
    ).toBe(false);
    expect(
      hayQueAvisar({ ...CANDIDATA, ultimo_origen_fuente: 'link' }, ABIERTO),
    ).toBe(false);
  });

  it('no avisa si una persona ya pausó el checkout', () => {
    expect(
      hayQueAvisar(
        { ...CANDIDATA, checkout: { paso: 'pago', pausado: true } },
        ABIERTO,
      ),
    ).toBe(false);
  });

  it('un aviso por pedido: no repite dentro de 6 horas', () => {
    expect(
      hayQueAvisar(
        { ...CANDIDATA, aviso_medio_pedido_en: '2026-12-03T22:00:00.000Z' },
        ABIERTO,
      ),
    ).toBe(false);
    expect(
      hayQueAvisar(
        { ...CANDIDATA, aviso_medio_pedido_en: '2026-12-03T17:00:00.000Z' },
        ABIERTO,
      ),
    ).toBe(true);
  });

  it('el aviso dice cuántos minutos lleva y que el bot se calla al escribirle', () => {
    expect(minutosCallado(CANDIDATA, ABIERTO)).toBe(13);
    expect(motivoMedioPedido(13)).toContain('13 minutos');
    expect(motivoMedioPedido(13)).toContain('el bot se calla');
    expect(pushMedioPedido(CANDIDATA, 13)).toEqual({
      titulo: 'Pedido a medias: +573001112233 (WhatsApp)',
      cuerpo: 'Llegó por un anuncio y lleva 13 min sin escribir. Retómalo.',
      etiqueta: 'chat-cv-1',
      url: '/admin/seguimiento',
    });
  });
});

function crear(opciones: {
  candidatas?: CandidataMedioPedido[];
  pedidoEnCurso?: string | null;
  pedidoReciente?: boolean;
}) {
  const marcadas: string[] = [];
  const notificar = jest.fn();
  const avisar = jest.fn();
  const q = {
    select: () => q,
    eq: () => q,
    gte: () => q,
    lte: () => q,
    or: () => q,
    returns: () =>
      Promise.resolve({ data: opciones.candidatas ?? [], error: null }),
    update: () => ({
      eq: (_c: string, id: string) => {
        marcadas.push(id);
        return Promise.resolve({ error: null });
      },
    }),
  };
  const pedidos = {
    pedidoEnCursoDeConversacion: jest
      .fn()
      .mockResolvedValue(opciones.pedidoEnCurso ?? null),
    tienePedidoReciente: jest
      .fn()
      .mockResolvedValue(opciones.pedidoReciente ?? false),
  };
  const servicio = new AvisoMedioPedidoService(
    { getClient: () => ({ from: () => q }) } as unknown as SupabaseService,
    { notificar } as unknown as AvisoEquipoService,
    { avisar } as unknown as PushService,
    pedidos as unknown as PedidosConsultasService,
  );
  return { servicio, marcadas, notificar, avisar, pedidos };
}

describe('AvisoMedioPedidoService', () => {
  it('avisa al equipo por correo, WhatsApp de cocina y push, y marca el chat', async () => {
    const { servicio, marcadas, notificar, avisar } = crear({
      candidatas: [CANDIDATA],
    });

    await servicio.ejecutar(ABIERTO);

    expect(marcadas).toEqual(['cv-1']);
    expect(notificar).toHaveBeenCalledWith(
      expect.objectContaining({
        conversacionId: 'cv-1',
        motivo: motivoMedioPedido(13),
      }),
    );
    expect(avisar).toHaveBeenCalledWith(
      expect.objectContaining({ etiqueta: 'chat-cv-1' }),
    );
  });

  it('si el cliente ya hizo el pedido, solo marca', async () => {
    const { servicio, marcadas, notificar, pedidos } = crear({
      candidatas: [CANDIDATA],
      pedidoReciente: true,
    });

    await servicio.ejecutar(ABIERTO);

    expect(pedidos.tienePedidoReciente).toHaveBeenCalledWith(
      '573001112233',
      expect.any(Number),
    );
    expect(marcadas).toEqual(['cv-1']);
    expect(notificar).not.toHaveBeenCalled();
  });

  it('salta los chats que no vinieron de un anuncio', async () => {
    const { servicio, marcadas, notificar } = crear({
      candidatas: [{ ...CANDIDATA, ultimo_origen_fuente: null }],
    });
    await servicio.ejecutar(ABIERTO);
    expect(marcadas).toEqual([]);
    expect(notificar).not.toHaveBeenCalled();
  });

  it('antes de las 4:00 p.m. no hace nada', async () => {
    const { servicio, notificar } = crear({ candidatas: [CANDIDATA] });
    await servicio.ejecutar(RESERVAS);
    expect(notificar).not.toHaveBeenCalled();
  });
});
