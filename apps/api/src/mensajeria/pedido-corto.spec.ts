import type { ProductoDto } from '../catalog/catalog.service';
import { leerPedidoCorto, resolverPedidoCorto } from './pedido-corto';

const producto = (
  id: string,
  nombre: string,
  variantes: [string, string][],
): ProductoDto => ({
  id,
  nombre,
  descripcion: null,
  imagen_url: null,
  destacado: false,
  categoria_id: 'cat-1',
  slug: id,
  ventas_historicas: null,
  variantes: variantes.map(([vid, vnombre]) => ({
    id: vid,
    nombre: vnombre,
    precio: 1,
    precio_oferta: null,
  })),
});

const MENU = [
  producto('p-he', 'Pizza Horebs Especial', [
    ['v-he-p', 'Personal'],
    ['v-he-m', 'Mediana'],
    ['v-he-g', 'Grande'],
  ]),
  producto('p-pz', 'Panzerotti', [['v-pz', 'Única']]),
];

describe('leerPedidoCorto', () => {
  it.each([
    ['1 grande', 'Grande', 1],
    ['Una mediana', 'Mediana', 1],
    ['dos personales', 'Personal', 2],
    ['Dame 3 grandes por favor', 'Grande', 3],
    ['la grande!', 'Grande', 1],
    ['quiero una pizza grande', 'Grande', 1],
    ['sí, una tamaño mediana', 'Mediana', 1],
  ])('"%s" → %s x%i', (texto, tamano, cantidad) => {
    expect(leerPedidoCorto(texto)).toMatchObject({
      medida: { nombre: tamano },
      cantidad,
    });
  });

  it.each([
    '¿cuántas porciones trae la grande?',
    'una grande y una mediana',
    'una hawaiana grande',
    'grande es mejor?',
    '0 grandes',
    '25 grandes',
    'hola',
  ])('"%s" no es un pedido corto', (texto) => {
    expect(leerPedidoCorto(texto)).toBeNull();
  });
});

describe('resolverPedidoCorto', () => {
  it('toma el producto que el bot acaba de mostrar', () => {
    expect(
      resolverPedidoCorto(
        '1 grande',
        ['Pizza Horebs Especial, la firma de la casa 🍕\n• Personal $1'],
        MENU,
      ),
    ).toEqual({
      producto: MENU[0],
      varianteId: 'v-he-g',
      cantidad: 1,
    });
  });

  it('null si el producto no tiene ese tamaño o no hay uno claro', () => {
    expect(
      resolverPedidoCorto(
        '1 grande',
        ['Productos mostrados: Panzerotti'],
        MENU,
      ),
    ).toBeNull();
    expect(
      resolverPedidoCorto(
        '1 grande',
        ['Productos mostrados: Pizza Horebs Especial, Panzerotti'],
        MENU,
      ),
    ).toBeNull();
    expect(resolverPedidoCorto('1 grande', [], MENU)).toBeNull();
  });
});
