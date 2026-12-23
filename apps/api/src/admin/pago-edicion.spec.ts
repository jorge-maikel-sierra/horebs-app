import { pagoAlEditar } from './pago-edicion';

const SIN = { pago_efectivo: null, pago_transferencia: null };

describe('pagoAlEditar', () => {
  it('cambiar a mixto parte el total por la mitad', () => {
    expect(
      pagoAlEditar(
        { metodo_pago: 'mixto' },
        { metodo_pago: 'efectivo', total: 30000 },
        undefined,
      ),
    ).toEqual({ pago_efectivo: 15000, pago_transferencia: 15000 });
  });

  it('usa el efectivo que manda la caja', () => {
    expect(
      pagoAlEditar(
        { metodo_pago: 'mixto', pago_efectivo: 10000 },
        { metodo_pago: 'efectivo', total: 30000 },
        undefined,
      ),
    ).toEqual({ pago_efectivo: 10000, pago_transferencia: 20000 });
  });

  it('salir de mixto borra la división', () => {
    expect(
      pagoAlEditar(
        { metodo_pago: 'transferencia' },
        { metodo_pago: 'mixto', total: 30000, pago_efectivo: 10000 },
        undefined,
      ),
    ).toEqual(SIN);
  });

  it('si cambia el total de un mixto, conserva el efectivo', () => {
    expect(
      pagoAlEditar(
        { estado: 'confirmado' },
        { metodo_pago: 'mixto', total: 30000, pago_efectivo: 10000 },
        40000,
      ),
    ).toEqual({ pago_efectivo: 10000, pago_transferencia: 30000 });
  });

  it('si el efectivo ya no cabe, parte por la mitad', () => {
    expect(
      pagoAlEditar(
        {},
        { metodo_pago: 'mixto', total: 30000, pago_efectivo: 25000 },
        20000,
      ),
    ).toEqual({ pago_efectivo: 10000, pago_transferencia: 10000 });
  });

  it('no toca nada si el pago no cambia', () => {
    expect(
      pagoAlEditar(
        { estado: 'entregado' },
        { metodo_pago: 'efectivo', total: 30000 },
        undefined,
      ),
    ).toEqual({});
  });
});
