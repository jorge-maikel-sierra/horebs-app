import {
  inicioTablero,
  lunesDe,
  pedidosPorChat,
  tableroSemanal,
  type FilaChatAnuncio,
  type FilaPedidoAnuncio,
} from './anuncios-semanas';

function chat(p: Partial<FilaChatAnuncio> = {}): FilaChatAnuncio {
  return {
    id: 'c1',
    canal: 'whatsapp',
    identificador_externo: '573001112233',
    origen_anuncio_id: 'ad1',
    origen_titulo: 'Pizza Hawaiana',
    // Lunes 30 nov 2026, 7:00 p.m. en Bogotá.
    origen_capturado_en: '2026-12-01T00:00:00Z',
    carrito_en: null,
    ...p,
  };
}

function pedido(p: Partial<FilaPedidoAnuncio> = {}): FilaPedidoAnuncio {
  return {
    id: 'p1',
    conversacion_id: 'c1',
    origen_anuncio_id: 'ad1',
    estado: 'entregado',
    total: '50000',
    created_at: '2026-12-01T00:30:00Z',
    clientes: null,
    ...p,
  };
}

describe('lunesDe e inicioTablero', () => {
  it('lleva cualquier día a su lunes, también el domingo', () => {
    expect(lunesDe('2026-12-03')).toBe('2026-11-30');
    expect(lunesDe('2026-11-30')).toBe('2026-11-30');
    expect(lunesDe('2026-12-06')).toBe('2026-11-30');
  });

  it('usa la fecha de Bogotá: el jueves 11 p. m. todavía es jueves', () => {
    // 4 dic 04:00 UTC = jueves 3 dic 11:00 p. m. en Bogotá.
    const ahora = new Date('2026-12-04T04:00:00Z');
    expect(inicioTablero(1, ahora)).toBe('2026-11-30');
    expect(inicioTablero(8, ahora)).toBe('2026-10-12');
  });
});

describe('pedidosPorChat', () => {
  it('liga la venta de caja sin conversación por teléfono y anuncio', () => {
    const caja = pedido({
      id: 'p2',
      conversacion_id: null,
      clientes: { telefono: '300 111 2233' },
    });
    const otroAnuncio = pedido({
      id: 'p3',
      conversacion_id: null,
      origen_anuncio_id: 'ad2',
      clientes: { telefono: '3001112233' },
    });
    const r = pedidosPorChat([chat()], [caja, otroAnuncio]);
    expect(r.get('c1')?.map((p) => p.id)).toEqual(['p2']);
  });
});

describe('tableroSemanal', () => {
  const vacio = { chats: [], pedidos: [], gasto: [], creativos: [] };

  it('devuelve las semanas pedidas, la más reciente primero, aunque estén vacías', () => {
    const r = tableroSemanal('2026-11-23', 2, vacio);
    expect(r.map((s) => [s.inicio, s.fin])).toEqual([
      ['2026-11-30', '2026-12-06'],
      ['2026-11-23', '2026-11-29'],
    ]);
    expect(r[0].total).toEqual({
      chats: 0,
      carritos: 0,
      pedidos: 0,
      entregados: 0,
      ventas: 0,
    });
  });

  it('arma el embudo por canal y por anuncio; un pedido cuenta como carrito', () => {
    const r = tableroSemanal('2026-11-30', 1, {
      chats: [
        chat(),
        chat({ id: 'c2', carrito_en: '2026-12-02T01:00:00Z' }),
        chat({ id: 'c3', canal: 'messenger', origen_anuncio_id: 'ad2' }),
      ],
      pedidos: [
        pedido(),
        pedido({ id: 'px', conversacion_id: 'c3', estado: 'cancelado' }),
      ],
      gasto: [
        { fecha: '2026-11-30', anuncio_id: 'ad1', gasto: '20000' },
        { fecha: '2026-12-01', anuncio_id: 'ad3', gasto: 5000 },
      ],
      creativos: [
        {
          anuncio_id: 'ad1',
          nombre: 'Hawaiana CTWA',
          estado: null,
          miniatura_url: null,
          titulo: null,
          texto: null,
        },
      ],
    });
    const [s] = r;
    expect(s.total).toEqual({
      chats: 3,
      carritos: 2,
      pedidos: 1,
      entregados: 1,
      ventas: 50000,
    });
    expect(s.gasto).toBe(25000);
    expect(s.canales.map((c) => [c.canal, c.chats])).toEqual([
      ['whatsapp', 2],
      ['messenger', 1],
    ]);
    const ad1 = s.anuncios.find((a) => a.anuncio_id === 'ad1');
    expect(ad1).toMatchObject({
      nombre: 'Hawaiana CTWA',
      canales: ['whatsapp'],
      chats: 2,
      carritos: 2,
      pedidos: 1,
      gasto: 20000,
      costo_por_pedido: 20000,
    });
    // Anuncio con gasto y sin chats: también sale, para ver lo que no trajo nada.
    expect(s.anuncios.find((a) => a.anuncio_id === 'ad3')).toMatchObject({
      chats: 0,
      gasto: 5000,
      nombre: 'Anuncio …ad3',
    });
  });

  it('el carrito o pedido de más de 7 días después del clic no cuenta', () => {
    const [s] = tableroSemanal('2026-11-30', 1, {
      ...vacio,
      chats: [chat({ carrito_en: '2026-12-09T00:00:00Z' })],
      pedidos: [pedido({ created_at: '2026-12-09T00:00:00Z' })],
    });
    expect(s.total.carritos).toBe(0);
    expect(s.total.pedidos).toBe(0);
  });

  it('el chat cuenta en la semana de Bogotá en que llegó', () => {
    // Lunes 30 nov 03:00 UTC = domingo 29 nov 10:00 p. m. en Bogotá.
    const r = tableroSemanal('2026-11-23', 2, {
      ...vacio,
      chats: [chat({ origen_capturado_en: '2026-11-30T03:00:00Z' })],
    });
    expect(r[0].total.chats).toBe(0);
    expect(r[1].total.chats).toBe(1);
  });
});
