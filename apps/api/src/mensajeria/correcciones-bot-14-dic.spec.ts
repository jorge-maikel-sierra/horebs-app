import type {
  ItemCarritoResuelto,
  ProductoDto,
} from '../catalog/catalog.service';
import { esAjenoAlPaso } from './adicionales';
import { ahorroConCombo, botonesLoMismo } from './combo-ahorro';
import {
  botonMitad,
  horaEscrita,
  mitadDeBoton,
  quierePagarPorTransferencia,
} from './checkout-whatsapp';
import { aplicarEdicionCarrito, leerEdicionCarrito } from './edicion-carrito';
import { esPreguntaPorElPedido } from './estado-pedido-cliente';
import { medidaNoVerificada } from './medida-verificada';
import { pideTotalConDomicilio } from './total-con-domicilio';

const item = (extra: Partial<ItemCarritoResuelto>): ItemCarritoResuelto => ({
  varianteId: 'v1',
  productoNombre: 'Pizza Hawaiana',
  varianteNombre: 'Mediana',
  conTamanos: true,
  cantidad: 1,
  precio: 30000,
  ...extra,
});

describe('esAjenoAlPaso: textos que no son un adicional', () => {
  it.each([
    'Humano',
    'cuánto es?',
    'Calle 4 # 5-53',
    'gracias',
    'Par el',
    'Por el batallón',
  ])('%s se ignora', (t) => expect(esAjenoAlPaso(t)).toBe(true));
  it('un adicional real no es ajeno', () => {
    expect(esAjenoAlPaso('pepperoni')).toBe(false);
  });
});

describe('pideTotalConDomicilio con las frases del 13–14 dic', () => {
  it.each(['cuánto es?', 'cuanto sale todo', 'la cuenta', 'cuánto me queda'])(
    '%s',
    (t) => expect(pideTotalConDomicilio(t)).toBe(true),
  );
});

describe('horaEscrita', () => {
  it.each([
    ['6pm', '18:00'],
    ['para la 6', '18:00'],
    ['7:30 p.m.', '19:30'],
    ['las 5', '17:00'],
    ['8 pm', '20:00'],
  ])('%s → %s', (t, esperado) => expect(horaEscrita(t)).toBe(esperado));
  it.each(['hola', 'calle 8', '25:00', 'tres pizzas'])('%s no es hora', (t) =>
    expect(horaEscrita(t)).toBeNull(),
  );
});

describe('quierePagarPorTransferencia', () => {
  it.each(['transferencia', 'mejor por nequi', 'pago por daviplata'])(
    '%s',
    (t) => expect(quierePagarPorTransferencia(t)).toBe(true),
  );
  it.each(['ya transferí', 'te mando el comprobante', 'hola'])('%s no', (t) =>
    expect(quierePagarPorTransferencia(t)).toBe(false),
  );
});

describe('botones de mitad y mitad', () => {
  it('ida y vuelta', () => {
    expect(mitadDeBoton(botonMitad('a', 'b'))).toEqual({
      varianteId: 'a',
      varianteMitadId: 'b',
    });
  });
  it('"otro" no es una mitad', () => {
    expect(mitadDeBoton('ck:mitad:otro')).toBeNull();
  });
});

describe('medidaNoVerificada', () => {
  it('bloquea "10 porciones" y la capacidad de personas', () => {
    expect(medidaNoVerificada('La grande trae 10 porciones')).not.toBeNull();
    expect(
      medidaNoVerificada('La mediana alcanza para 2 a 3 personas'),
    ).not.toBeNull();
  });
  it('deja pasar las medidas reales', () => {
    expect(
      medidaNoVerificada('La grande trae 12 porciones de 40 cm'),
    ).toBeNull();
    expect(medidaNoVerificada('La personal: 6 porciones, 24 cm')).toBeNull();
  });
});

describe('esPreguntaPorElPedido con saludo', () => {
  it('"Hola, se demora?" es por el pedido', () => {
    expect(esPreguntaPorElPedido('Hola, se demora?')).toBe(true);
  });
});

describe('edición del carrito', () => {
  const pizzas = [
    item({ varianteId: 'h-m', productoNombre: 'Pizza Hawaiana' }),
    item({ varianteId: 'p-m', productoNombre: 'Pizza Pollo' }),
  ];
  const productos = [
    {
      id: 'ph',
      nombre: 'Pizza Hawaiana',
      variantes: [
        { id: 'h-m', nombre: 'Mediana', precio: 30000 },
        { id: 'h-g', nombre: 'Grande', precio: 45000 },
      ],
    },
    {
      id: 'pp',
      nombre: 'Pizza Pollo',
      variantes: [
        { id: 'p-m', nombre: 'Mediana', precio: 30000 },
        { id: 'p-g', nombre: 'Grande', precio: 46000 },
      ],
    },
  ] as unknown as ProductoDto[];
  const carrito = [
    { varianteId: 'h-m', cantidad: 1 },
    { varianteId: 'p-m', cantidad: 1 },
  ];

  it('no confunde una pregunta con una edición', () => {
    expect(leerEdicionCarrito('cuántas porciones son la grande')).toBeNull();
    expect(leerEdicionCarrito('agrega una grande')).toBeNull();
  });

  it('"las dos son grandes" pasa ambas a grande', () => {
    const e = leerEdicionCarrito('las dos pizzas son grandes');
    expect(e).toMatchObject({ tipo: 'tamano', tamano: 'Grande' });
    const r = aplicarEdicionCarrito(e!, carrito, pizzas, productos);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.carrito.map((i) => i.varianteId).sort()).toEqual(['h-g', 'p-g']);
    }
  });

  it('con dos pizzas, "quita la pizza 2" quita la segunda', () => {
    const e = leerEdicionCarrito('quita la pizza 2');
    const r = aplicarEdicionCarrito(e!, carrito, pizzas, productos);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.carrito.map((i) => i.varianteId)).toEqual(['h-m']);
  });

  it('no quita la única pizza', () => {
    const e = leerEdicionCarrito('quita la pizza');
    const r = aplicarEdicionCarrito(e!, [carrito[0]], [pizzas[0]], productos);
    expect(r.ok).toBe(false);
  });

  it('pregunta cuál si es ambiguo', () => {
    const e = leerEdicionCarrito('cámbiala a grande');
    const r = aplicarEdicionCarrito(e!, carrito, pizzas, productos);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.texto).toContain('¿Cuál pizza?');
  });
});

describe('ahorroConCombo', () => {
  const combo = {
    id: 'c',
    nombre: 'Combo Personal',
    variantes: [
      { id: 'c-coca', nombre: 'Coca-Cola 400 ml', precio: 21900 },
      { id: 'c-jugo', nombre: 'Jugo Hit 400 ml', precio: 21900 },
    ],
  } as unknown as ProductoDto;
  const pizza = item({
    productoNombre: 'Pizza de Jamón y Queso',
    varianteNombre: 'Personal',
    precio: 15000,
  });
  const coca = item({
    varianteId: 'b1',
    productoNombre: 'Bebidas',
    varianteNombre: 'Coca-Cola 400 ml',
    precio: 4000,
  });

  it('ofrece el combo si sale más barato con domicilio', () => {
    const a = ahorroConCombo([pizza, coca], [combo]);
    expect(a?.varianteId).toBe('c-coca');
    expect(a?.texto).toContain('$21.900');
    expect(botonesLoMismo(a)).toHaveLength(3);
  });

  it('no ofrece nada si el pedido es otro', () => {
    expect(ahorroConCombo([pizza], [combo])).toBeNull();
    expect(botonesLoMismo(null)).toHaveLength(3);
  });
});
