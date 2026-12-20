import type { ItemCarritoResuelto } from '../catalog/catalog.service';
import { quitaUnAdicional, quitarAdicionales } from './quitar-adicionales';

const resuelto = (
  varianteId: string,
  productoNombre: string,
  varianteNombre: string,
): ItemCarritoResuelto => ({
  varianteId,
  productoNombre,
  varianteNombre,
  conTamanos: true,
  cantidad: 1,
  precio: 1000,
});
const pizza = resuelto('p', 'Pizza Horebs Especial', 'Mediana');
const pepperoni = resuelto('a1', 'Adicional: Pepperoni', 'Mediana');
const borde = resuelto('a2', 'Adicional: Borde de queso', 'Mediana');
const carrito = [pizza, pepperoni, borde].map((i) => ({
  varianteId: i.varianteId,
  cantidad: 1,
}));

describe('quitar adicionales', () => {
  it('reconoce quitar un adicional y no cancelar el pedido', () => {
    expect(quitaUnAdicional('Cancelar la adición')).toBe(true);
    expect(quitaUnAdicional('quita el borde')).toBe(true);
    expect(quitaUnAdicional('Cancelar')).toBe(false);
    expect(quitaUnAdicional('cancelar el pedido')).toBe(false);
  });

  it('sin nombre quita todos los adicionales y deja la pizza', () => {
    const r = quitarAdicionales('Cancelar la adición', carrito, [
      pizza,
      pepperoni,
      borde,
    ]);
    expect(r.ok && r.carrito.map((i) => i.varianteId)).toEqual(['p']);
  });

  it('con nombre quita solo ese', () => {
    const r = quitarAdicionales('quita el pepperoni', carrito, [
      pizza,
      pepperoni,
      borde,
    ]);
    expect(r.ok && r.carrito.map((i) => i.varianteId)).toEqual(['p', 'a2']);
  });

  it('sin adicionales en el carrito no hace nada', () => {
    expect(quitarAdicionales('quita el borde', carrito, [pizza]).ok).toBe(
      false,
    );
  });
});
