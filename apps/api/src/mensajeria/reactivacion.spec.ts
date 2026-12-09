import { CODIGO_NO_ENTREGABLE } from './entregas-whatsapp';
import {
  clasificar,
  pedidoTrasEnvio,
  resumir,
  telefono10,
  type SenalesReactivacion,
} from './reactivacion';

const ENVIADO = '2026-12-09T22:30:00.000Z';
const fila = { estado: 'enviado' as const, enviado_en: ENVIADO };
const nada: SenalesReactivacion = {
  pedidoId: null,
  respondio: false,
  baja: false,
  leido: false,
  falloCodigo: null,
};
const dias = 7;
const al = (d: number): Date => new Date(Date.parse(ENVIADO) + d * 86400000);

describe('clasificar', () => {
  it('sigue "enviado" mientras no pasen los días de espera', () => {
    expect(clasificar(fila, nada, al(6.9), dias)).toBe('enviado');
  });

  it('sin respuesta en 7 días separa a quien leyó de quien no lo leyó', () => {
    expect(clasificar(fila, nada, al(7), dias)).toBe('no_leyo');
    expect(clasificar(fila, { ...nada, leido: true }, al(8), dias)).toBe(
      'leyo_sin_responder',
    );
  });

  it('el pedido gana a todo lo demás', () => {
    const senales = { ...nada, pedidoId: 'p1', respondio: true, baja: true };
    expect(clasificar(fila, senales, al(1), dias)).toBe('pidio');
  });

  it('la baja y los fallos de Meta se marcan de una vez', () => {
    expect(clasificar(fila, { ...nada, baja: true }, al(1), dias)).toBe('baja');
    expect(
      clasificar(
        fila,
        { ...nada, falloCodigo: CODIGO_NO_ENTREGABLE },
        al(0),
        dias,
      ),
    ).toBe('numero_invalido');
    expect(
      clasificar(fila, { ...nada, falloCodigo: 131049 }, al(0), dias),
    ).toBe('no_entregado');
  });

  it('respondió aunque no haya pedido, y sigue así pasada la espera', () => {
    expect(clasificar(fila, { ...nada, respondio: true }, al(2), dias)).toBe(
      'respondio',
    );
    expect(
      clasificar(
        { estado: 'respondio', enviado_en: ENVIADO },
        { ...nada, respondio: true },
        al(10),
        dias,
      ),
    ).toBe('respondio');
  });
});

describe('pedidoTrasEnvio', () => {
  const pedidos = [
    { id: 'antes', fecha: al(-1), telefono10: '3001234567' },
    { id: 'segundo', fecha: al(3), telefono10: '3001234567' },
    { id: 'primero', fecha: al(1), telefono10: '3001234567' },
    { id: 'tarde', fecha: al(8), telefono10: '3009999999' },
    { id: 'otro', fecha: al(1), telefono10: '3110000000' },
  ];

  it('toma el primer pedido del teléfono dentro de la ventana', () => {
    expect(pedidoTrasEnvio(pedidos, '573001234567', ENVIADO, dias)).toBe(
      'primero',
    );
  });

  it('no cuenta pedidos fuera de la ventana', () => {
    expect(pedidoTrasEnvio(pedidos, '573009999999', ENVIADO, dias)).toBeNull();
  });
});

describe('telefono10', () => {
  it('cruza wa_id y teléfonos digitados por sus últimos 10 dígitos', () => {
    expect(telefono10('573001234567')).toBe('3001234567');
    expect(telefono10('+57 300 123 4567')).toBe('3001234567');
    expect(telefono10(null)).toBe('');
  });
});

describe('resumir', () => {
  it('cuenta por estado y calcula las tasas sobre los enviados', () => {
    const r = resumir(
      [
        'pendiente',
        'pendiente',
        'ya_volvio',
        'enviado',
        'pidio',
        'respondio',
        'no_leyo',
        'numero_invalido',
      ],
      65700,
      { activa: true, maxDia: 50, dias: 7 },
    );
    expect(r.total).toBe(8);
    expect(r.enviados).toBe(5);
    expect(r.por_estado.pendiente).toBe(2);
    expect(r.por_estado.leyo_sin_responder).toBe(0);
    expect(r.pedidos).toBe(1);
    expect(r.ventas).toBe(65700);
    expect(r.tasa_respuesta).toBe(40);
    expect(r.tasa_pedido).toBe(20);
  });

  it('sin envíos las tasas quedan en null', () => {
    const r = resumir(['pendiente'], 0, { activa: false, maxDia: 50, dias: 7 });
    expect(r.tasa_respuesta).toBeNull();
    expect(r.tasa_pedido).toBeNull();
  });
});
