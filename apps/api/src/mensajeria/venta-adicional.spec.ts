import type {
  ItemCarritoResuelto,
  ProductoDto,
} from '../catalog/catalog.service';
import { bebidaSugerida, textoOfertaBebida } from './venta-adicional';

function pizza(tamano: string, cantidad = 1): ItemCarritoResuelto {
  return {
    varianteId: `hawaiana-${tamano}`,
    productoNombre: 'Pizza Hawaiana',
    varianteNombre: tamano,
    conTamanos: true,
    cantidad,
    precio: 45000,
  };
}

const BEBIDAS: ProductoDto = {
  id: 'bebidas',
  nombre: 'Bebidas',
  descripcion: null,
  imagen_url: null,
  destacado: false,
  categoria_id: 'cat',
  slug: null,
  ventas_historicas: null,
  variantes: [
    {
      id: 'coca-400',
      nombre: 'Coca-Cola 400ml',
      precio: 4000,
      precio_oferta: null,
    },
    {
      id: 'coca-15',
      nombre: 'Coca-Cola 1.5L',
      precio: 9000,
      precio_oferta: null,
    },
  ],
};

describe('bebidaSugerida', () => {
  it('con una grande ofrece la Coca-Cola de 1,5 L con su precio de la base', () => {
    expect(bebidaSugerida([pizza('Grande')], [BEBIDAS])).toEqual({
      varianteId: 'coca-15',
      nombre: 'Coca-Cola 1.5L',
      precio: 9000,
    });
  });

  it('con una sola personal ofrece la de 400 ml', () => {
    expect(bebidaSugerida([pizza('Personal')], [BEBIDAS])?.varianteId).toBe(
      'coca-400',
    );
  });

  it('con dos personales ofrece la de 1,5 L', () => {
    expect(bebidaSugerida([pizza('Personal', 2)], [BEBIDAS])?.varianteId).toBe(
      'coca-15',
    );
  });

  it('no ofrece nada si ya lleva bebida, si es un combo o si no hay pizza', () => {
    const bebida: ItemCarritoResuelto = {
      varianteId: 'coca-15',
      productoNombre: 'Bebidas',
      varianteNombre: 'Coca-Cola 1.5L',
      conTamanos: true,
      cantidad: 1,
      precio: 9000,
    };
    const combo: ItemCarritoResuelto = {
      varianteId: 'combo',
      productoNombre: 'Combo Personal',
      varianteNombre: 'Con Coca-Cola 400 ml',
      conTamanos: true,
      cantidad: 1,
      precio: 21900,
    };
    expect(bebidaSugerida([pizza('Grande'), bebida], [BEBIDAS])).toBeNull();
    expect(bebidaSugerida([combo], [BEBIDAS])).toBeNull();
    expect(bebidaSugerida([], [BEBIDAS])).toBeNull();
  });

  it('no ofrece nada si la bebida no está en el catálogo', () => {
    expect(bebidaSugerida([pizza('Grande')], [])).toBeNull();
  });

  it('el texto lleva nombre y precio reales', () => {
    expect(
      textoOfertaBebida({
        varianteId: 'x',
        nombre: 'Coca-Cola 1.5L',
        precio: 9000,
      }),
    ).toBe('¿Le sumamos una Coca-Cola 1.5L por $9.000? 🥤');
  });
});
