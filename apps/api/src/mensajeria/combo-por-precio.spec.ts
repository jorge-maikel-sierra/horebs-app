import type { ProductoDto } from '../catalog/catalog.service';
import { comboPedidoPorPrecio } from './combo-por-precio';

const combo = {
  nombre: 'Combo Personal',
  variantes: [{ id: 'v1', nombre: 'Con Coca-Cola 400 ml', precio: 21900 }],
} as unknown as ProductoDto;
const especial = {
  nombre: 'Pizza Horebs Especial',
  variantes: [{ id: 'v2', nombre: 'Personal', precio: 25000 }],
} as unknown as ProductoDto;
const productos = [especial, combo];

describe('comboPedidoPorPrecio', () => {
  it.each([
    'La pizza personal de $21.900 calle 12B 21-44',
    'en la publicación dice que $21900',
    'la pizza de 21 900',
  ])('%s → el combo', (texto) => {
    expect(comboPedidoPorPrecio(texto, productos)).toEqual({
      otroTamano: false,
    });
  });

  it('combo mediano: solo hay uno', () => {
    expect(
      comboPedidoPorPrecio(
        'El Combo Mediano tiene cuantas Porciónes',
        productos,
      ),
    ).toEqual({ otroTamano: true });
  });

  it('un pago o un total con ese valor no es la pregunta del anuncio', () => {
    expect(
      comboPedidoPorPrecio('Pagaré en efectivo $21.900', productos),
    ).toBeNull();
    expect(comboPedidoPorPrecio('la de 25 mil', productos)).toBeNull();
  });

  it('sin combo en el catálogo no hace nada', () => {
    expect(comboPedidoPorPrecio('combo mediano', [especial])).toBeNull();
  });
});
