import type { ItemCarritoResuelto } from '../catalog/catalog.service';
import type { ItemCarritoPendiente } from './conversaciones.tipos';
import { aplicarEdicionItems, leerEdicionItems } from './edicion-items';

const item = (
  varianteId: string,
  productoNombre: string,
  cantidad: number,
  conTamanos = false,
): ItemCarritoResuelto => ({
  varianteId,
  productoNombre,
  varianteNombre: conTamanos ? 'Personal' : 'Único',
  conTamanos,
  cantidad,
  precio: 1000,
});
const pend = (varianteId: string, cantidad: number): ItemCarritoPendiente => ({
  varianteId,
  cantidad,
});

describe('leerEdicionItems', () => {
  it.each(['Solo una', 'solo 1', 'Es solo una', 'una sola'])(
    '"%s" baja la cantidad',
    (t) => expect(leerEdicionItems(t)?.tipo).toBe('cantidad'),
  );
  it('"quita la Coca-Cola" quita un producto', () => {
    expect(leerEdicionItems('quita la Coca-Cola')?.tipo).toBe('quitarItem');
  });
  it.each(['cuántas porciones trae?', 'hola', 'una pizza grande por favor'])(
    '"%s" no es una edición',
    (t) => expect(leerEdicionItems(t)).toBeNull(),
  );
});

describe('aplicarEdicionItems', () => {
  const hawaiana = item('h', 'Pizza Hawaiana', 2, true);
  const coca = item('c', 'Coca-Cola 400ml', 1);
  const carrito = [pend('h', 2), pend('c', 1)];

  it('"solo una" deja una Hawaiana (caso del 16 dic)', () => {
    const e = leerEdicionItems('Solo una')!;
    const r = aplicarEdicionItems(e, carrito, [hawaiana, coca]);
    expect(r).toMatchObject({ ok: true });
    if (r.ok) expect(r.carrito).toEqual([pend('h', 1), pend('c', 1)]);
  });

  it('si hay dos con cantidad pregunta de cuál', () => {
    const e = leerEdicionItems('solo una')!;
    const r = aplicarEdicionItems(
      e,
      [pend('h', 2), pend('c', 3)],
      [hawaiana, item('c', 'Coca-Cola 400ml', 3)],
    );
    expect(r.ok).toBe(false);
  });

  it('sin cantidades mayores a 1 no hace nada', () => {
    const e = leerEdicionItems('solo una')!;
    expect(aplicarEdicionItems(e, [pend('c', 1)], [coca])).toEqual({
      ok: false,
      texto: '',
    });
  });

  it('quita la bebida y deja la pizza', () => {
    const e = leerEdicionItems('quita la coca cola')!;
    const r = aplicarEdicionItems(e, carrito, [hawaiana, coca]);
    expect(r.ok && r.carrito).toEqual([pend('h', 2)]);
  });

  it('no deja el pedido vacío', () => {
    const e = leerEdicionItems('quita la coca cola')!;
    const r = aplicarEdicionItems(e, [pend('c', 1)], [coca]);
    expect(r.ok).toBe(false);
  });

  it('un nombre que no está en el carrito no cambia nada', () => {
    const e = leerEdicionItems('quita el jugo')!;
    expect(aplicarEdicionItems(e, carrito, [hawaiana, coca])).toEqual({
      ok: false,
      texto: '',
    });
  });
});
