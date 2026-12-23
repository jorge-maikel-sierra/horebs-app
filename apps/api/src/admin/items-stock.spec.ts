import { itemsConVariante } from './items-stock';

describe('itemsConVariante', () => {
  it('deja solo las líneas con variante del catálogo', () => {
    expect(
      itemsConVariante([
        { variante_id: 'v1', cantidad: 2 },
        { variante_id: null, cantidad: 5 },
        { variante_id: 'v2', cantidad: 1 },
      ]),
    ).toEqual([
      { variante_id: 'v1', cantidad: 2 },
      { variante_id: 'v2', cantidad: 1 },
    ]);
  });

  it('descarta campos que no son del movimiento de stock', () => {
    const [linea] = itemsConVariante([
      { variante_id: 'v1', cantidad: 3, precio_unitario: 9000 } as {
        variante_id: string;
        cantidad: number;
      },
    ]);
    expect(Object.keys(linea)).toEqual(['variante_id', 'cantidad']);
  });

  it('conserva la otra mitad de una pizza mitad y mitad', () => {
    expect(
      itemsConVariante([
        { variante_id: 'v1', variante_mitad_id: 'v2', cantidad: 1 },
        { variante_id: 'v3', variante_mitad_id: null, cantidad: 1 },
      ]),
    ).toEqual([
      { variante_id: 'v1', variante_mitad_id: 'v2', cantidad: 1 },
      { variante_id: 'v3', cantidad: 1 },
    ]);
  });

  it('sin líneas devuelve una lista vacía', () => {
    expect(itemsConVariante([])).toEqual([]);
  });
});
