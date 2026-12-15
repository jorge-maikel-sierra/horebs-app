import { cajasPorVenta, llevaCaja, type FilaVarianteEmpaque } from './empaque';

function variante(
  id: string,
  nombre: string,
  producto: string,
  categoria: string,
): FilaVarianteEmpaque {
  return {
    id,
    nombre,
    productos: { nombre: producto, categorias: { nombre: categoria } },
  };
}

const VARIANTES = [
  variante('p-per', 'Personal', 'Pizza Hawaiana', 'Pizza'),
  variante('p-med', 'Mediana', 'Pizza Hawaiana', 'Pizza'),
  variante('p-gra', 'Grande', 'Pizza Hawaiana', 'Pizza'),
  variante('combo', 'Con Coca-Cola 400 ml', 'Combo Personal', 'Pizza'),
  variante('adic', 'Grande', 'Adicional: Piña', 'Adicionales'),
  variante('beb', 'Agua Cristal', 'Bebidas', 'Bebidas'),
  variante('panz', 'Sabor jamón', 'Panzerotti', 'Panzerotti'),
];

describe('llevaCaja', () => {
  it('solo domicilio y recoger gastan caja, no la mesa', () => {
    expect(llevaCaja('domicilio')).toBe(true);
    expect(llevaCaja('retiro')).toBe(true);
    expect(llevaCaja('local')).toBe(false);
    expect(llevaCaja(undefined)).toBe(false);
    expect(llevaCaja(null)).toBe(false);
  });
});

describe('cajasPorVenta', () => {
  it('una caja por pizza según el tamaño', () => {
    const cajas = cajasPorVenta(
      [
        { variante_id: 'p-per', cantidad: 2 },
        { variante_id: 'p-med', cantidad: 1 },
        { variante_id: 'p-gra', cantidad: 3 },
      ],
      VARIANTES,
    );
    expect(Object.fromEntries(cajas)).toEqual({
      'Caja de pizza 24x24': 2,
      'Caja de pizza 30x30': 1,
      'Caja de pizza 40x40': 3,
    });
  });

  it('el combo personal gasta una caja 24x24', () => {
    const cajas = cajasPorVenta(
      [{ variante_id: 'combo', cantidad: 1 }],
      VARIANTES,
    );
    expect(Object.fromEntries(cajas)).toEqual({ 'Caja de pizza 24x24': 1 });
  });

  it('adicionales, bebidas y panzerotti no gastan caja', () => {
    const cajas = cajasPorVenta(
      [
        { variante_id: 'adic', cantidad: 1 },
        { variante_id: 'beb', cantidad: 2 },
        { variante_id: 'panz', cantidad: 2 },
      ],
      VARIANTES,
    );
    expect(cajas.size).toBe(0);
  });

  it('el mitad y mitad gasta una sola caja, la de la pizza cobrada', () => {
    const cajas = cajasPorVenta(
      [{ variante_id: 'p-gra', variante_mitad_id: 'p-med', cantidad: 1 }],
      VARIANTES,
    );
    expect(Object.fromEntries(cajas)).toEqual({ 'Caja de pizza 40x40': 1 });
  });
});
