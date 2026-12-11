import { interpretarNotas, textoDePizza } from './detalle-pizzas';

describe('interpretarNotas', () => {
  it('lee mitad y mitad con adicionales, quitar, cocción y observaciones', () => {
    const { pizzas, otras } = interpretarNotas(
      '2× ½ Hawaiana / ½ Pepperoni Grande · + Borde de queso (toda la pizza) · + Piña (½ Hawaiana) · Quitar/cambiar: sin cebolla, jamón por pollo · Cocción: bien cocida · Obs.: cortar en 8',
    );
    expect(otras).toEqual([]);
    expect(pizzas).toEqual([
      {
        cantidad: 2,
        tamano: 'Grande',
        sabor1: 'Hawaiana',
        sabor2: 'Pepperoni',
        adicionales: ['Borde de queso (toda la pizza)', 'Piña (½ Hawaiana)'],
        quitar: 'sin cebolla, jamón por pollo',
        coccion: 'bien cocida',
        observaciones: 'cortar en 8',
      },
    ]);
  });

  it('una pizza de un solo sabor y sin extras no inventa campos', () => {
    const { pizzas } = interpretarNotas('1× Horebs Especial Mediana');
    expect(pizzas[0]).toMatchObject({
      sabor1: 'Horebs Especial',
      sabor2: null,
      adicionales: [],
      quitar: null,
      coccion: null,
      observaciones: null,
    });
  });

  it('lo que no es una pizza queda como nota suelta', () => {
    const { pizzas, otras } = interpretarNotas(
      'Sin cebolla, por favor\nDescuento: $5.000',
    );
    expect(pizzas).toEqual([]);
    expect(otras).toEqual(['Sin cebolla, por favor', 'Descuento: $5.000']);
  });

  it('sin notas no hay nada', () => {
    expect(interpretarNotas(null)).toEqual({ pizzas: [], otras: [] });
  });
});

describe('textoDePizza', () => {
  it('nombra primer y segundo sabor', () => {
    const [pizza] = interpretarNotas(
      '1× ½ A / ½ B Grande · Cocción: poco cocida',
    ).pizzas;
    expect(textoDePizza(pizza)).toEqual([
      '1× Pizza Grande mitad y mitad',
      '  Primer sabor: A',
      '  Segundo sabor: B',
      '  Cocción: poco cocida',
    ]);
  });
});
