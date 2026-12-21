import { BadRequestException } from '@nestjs/common';
import { dividirPago } from './metodos-pago';

describe('dividirPago', () => {
  it('no divide los pagos que no son mixtos', () => {
    expect(dividirPago('efectivo', 50000)).toEqual({
      pago_efectivo: null,
      pago_transferencia: null,
    });
  });

  it('parte por la mitad si no se dice cuánto va en efectivo', () => {
    expect(dividirPago('mixto', 40000)).toEqual({
      pago_efectivo: 20000,
      pago_transferencia: 20000,
    });
  });

  it('deja el resto por transferencia', () => {
    expect(dividirPago('mixto', 40000, 15000)).toEqual({
      pago_efectivo: 15000,
      pago_transferencia: 25000,
    });
  });

  it.each([0, -5, 40000, 50000])('rechaza %s en efectivo', (efectivo) => {
    expect(() => dividirPago('mixto', 40000, efectivo)).toThrow(
      BadRequestException,
    );
  });
});
