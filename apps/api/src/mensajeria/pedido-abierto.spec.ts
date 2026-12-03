import type { CheckoutWhatsapp } from './conversaciones.tipos';
import {
  BOTONES_DUDA,
  contarDuda,
  esDudaDelPedido,
  MAX_DUDAS_POR_PASO,
  respuestaCortaConPedido,
  textoDuda,
} from './pedido-abierto';

describe('esDudaDelPedido', () => {
  it.each([
    '¿No son 45 mil???',
    'no era 35000?',
    '¿Cuánto es?',
    'cuanto me sale todo',
    'en cuánto quedó',
    '¿Cuál es el total?',
    'creo que se equivocaron',
    'me están cobrando de más',
  ])('"%s" es una duda del pedido', (texto) => {
    expect(esDudaDelPedido(texto)).toBe(true);
  });

  it.each([
    '¿Cuánto es el domicilio?',
    '¿cuánto se demora?',
    'cuanto es el adicional de queso',
    '¿Cuántas porciones trae?',
    'Ana Pérez',
    'para ya',
  ])('"%s" no lo es (tiene su propia respuesta o es un dato)', (texto) => {
    expect(esDudaDelPedido(texto)).toBe(false);
  });
});

describe('contarDuda', () => {
  it('suma en el mismo paso y vuelve a 1 si el cliente avanzó', () => {
    const checkout: CheckoutWhatsapp = { paso: 'hora' };
    expect(contarDuda(checkout)).toBe(1);
    expect(contarDuda(checkout)).toBe(MAX_DUDAS_POR_PASO);
    checkout.paso = 'pago';
    expect(contarDuda(checkout)).toBe(1);
    expect(checkout.dudas).toEqual({ paso: 'pago', veces: 1 });
  });
});

describe('textoDuda y sus botones', () => {
  it('muestra el resumen y ofrece corregir o una persona', () => {
    expect(textoDuda('*Total: $45.000*')).toContain('*Total: $45.000*');
    expect(BOTONES_DUDA.map((b) => b.id)).toEqual([
      'ped:corregir',
      'mnu:humano',
    ]);
  });
});

describe('respuestaCortaConPedido', () => {
  it.each(['Listo', 'no', 'No gracias', 'nada más', 'eso es todo', 'ok'])(
    '"%s" sigue el pedido',
    (texto) => {
      expect(respuestaCortaConPedido(texto)).toBe('seguir');
    },
  );

  it.each(['Sí', 'si quiero', 'otra'])('"%s" agrega algo más', (texto) => {
    expect(respuestaCortaConPedido(texto)).toBe('agregar');
  });

  it.each(['no sé qué pedir', 'listo, mi dirección es calle 10', 'hola'])(
    '"%s" no es una respuesta corta',
    (texto) => {
      expect(respuestaCortaConPedido(texto)).toBeNull();
    },
  );
});
