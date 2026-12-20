import { leerCambioEfectivo, notaDeCambio } from './cambio-efectivo';

describe('leerCambioEfectivo', () => {
  it.each([
    ['Vuelto para billete de 50', 50000],
    ['Billete de 100', 100000],
    ['Cambio para 40', 40000],
    ['Tengo un billete de 50 mil', 50000],
    ['Pagaré en efectivo $30.000 / Vuelto para $50.000', 50000],
    ['vuelto de 20k', 20000],
  ])('%s → %s', (texto, billete) => {
    expect(leerCambioEfectivo(texto)).toEqual({ billete });
  });

  it('habla de vuelto sin monto: pregunta con cuánto paga', () => {
    expect(leerCambioEfectivo('Tienen vuelto?')).toEqual({ billete: null });
  });

  it('no confunde cambiar algo del pedido ni "cambio" sin monto', () => {
    expect(leerCambioEfectivo('Cambio la dirección a la calle 12')).toBeNull();
    expect(leerCambioEfectivo('quiero hacer un cambio')).toBeNull();
    expect(leerCambioEfectivo('Hola buenas')).toBeNull();
  });

  it('arma la nota con el cambio que se lleva', () => {
    expect(notaDeCambio(50000, 45000)).toContain('$5.000');
  });
});
