import {
  esPreguntaPorElPedido,
  respuestaEstadoPedido,
} from './estado-pedido-cliente';

const PEDIDO = {
  id: 'be4d6afb-0000-0000-0000-000000000000',
  modalidad: 'domicilio',
};

describe('esPreguntaPorElPedido', () => {
  it.each([
    '¿Ya salió??',
    'ya viene?',
    '¿cuánto falta?',
    'cómo va mi pedido',
    'mi pedido?',
    'ya casi llega?',
    'amigo la pizza si va a venir',
    'si viene',
    'en cuanto llega ?',
  ])('"%s" pregunta por el pedido', (texto) => {
    expect(esPreguntaPorElPedido(texto)).toBe(true);
  });

  it.each([
    '¿Cuánto cuesta la grande?',
    'quiero hacer un pedido',
    'hola',
    'si llegan al barrio el progreso?',
  ])('"%s" no', (texto) => {
    expect(esPreguntaPorElPedido(texto)).toBe(false);
  });
});

describe('respuestaEstadoPedido', () => {
  it('cada estado en curso tiene su texto, sin pasar a una persona', () => {
    for (const estado of [
      'pendiente',
      'confirmado',
      'en_preparacion',
      'en_camino',
    ]) {
      const r = respuestaEstadoPedido({ ...PEDIDO, estado });
      expect(r.derivar).toBe(false);
      expect(r.texto).toContain('#');
    }
    expect(
      respuestaEstadoPedido({ ...PEDIDO, estado: 'pendiente' }).texto,
    ).toContain('30 minutos');
    expect(
      respuestaEstadoPedido({ ...PEDIDO, estado: 'en_camino' }).texto,
    ).toContain('en camino');
  });

  it('un pedido de caja nace entregado: no dice el estado, pasa al equipo', () => {
    const r = respuestaEstadoPedido({
      ...PEDIDO,
      estado: 'entregado',
      canal: 'pos',
    });
    expect(r.derivar).toBe(true);
    expect(r.texto).toContain('lo tiene el equipo');
    expect(r.texto).not.toContain('entregado');
  });

  it('entregado o cancelado no calza con "¿ya salió?": pasa a una persona', () => {
    expect(respuestaEstadoPedido({ ...PEDIDO, estado: 'entregado' })).toEqual(
      expect.objectContaining({ derivar: true }),
    );
    expect(respuestaEstadoPedido({ ...PEDIDO, estado: 'cancelado' })).toEqual(
      expect.objectContaining({ derivar: true }),
    );
  });
});

describe('esPreguntaPorElPedido: la espera (8 dic 2026)', () => {
  it.each(['Se demora ??', 'Se demora muchooooooo', 'Ya paso media hora'])(
    '"%s" pregunta por el pedido',
    (texto) => expect(esPreguntaPorElPedido(texto)).toBe(true),
  );

  it('"cuanto se demora" antes de pedir es la pregunta del tiempo de entrega', () => {
    expect(esPreguntaPorElPedido('cuanto se demora')).toBe(false);
  });
});
