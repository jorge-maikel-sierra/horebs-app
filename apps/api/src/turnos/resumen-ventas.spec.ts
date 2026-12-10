import { filtroRangoTurno, sumarVentas } from './resumen-ventas';

describe('sumarVentas', () => {
  it('suma caja, bot y web por método de pago (turno del 9 dic 2026)', () => {
    const resumen = sumarVentas([
      { canal: 'pos', metodo_pago: 'efectivo', total: '45000.00' },
      { canal: 'pos', metodo_pago: 'transferencia', total: '110000.00' },
      { canal: 'messenger', metodo_pago: 'transferencia', total: '35000.00' },
      { canal: 'whatsapp', metodo_pago: 'efectivo', total: 20000 },
      { canal: 'web', metodo_pago: 'tarjeta', total: '30000.00' },
    ]);
    expect(resumen).toEqual({
      total_efectivo: 65000,
      total_transferencia: 145000,
      total_tarjeta: 30000,
      total_ventas: 240000,
      cantidad_ventas: 5,
      total_otros_canales: 85000,
      cantidad_otros_canales: 3,
    });
  });

  it('el total suma los pedidos sin método de pago conocido', () => {
    const resumen = sumarVentas([
      { canal: 'whatsapp', metodo_pago: null, total: '10000' },
    ]);
    expect(resumen.total_ventas).toBe(10000);
    expect(resumen.total_efectivo).toBe(0);
  });

  it('sin pedidos da todo en cero', () => {
    expect(sumarVentas([]).total_ventas).toBe(0);
  });
});

describe('filtroRangoTurno', () => {
  it('cuenta una reserva por su hora de entrega y el resto por su creación', () => {
    expect(
      filtroRangoTurno('2026-12-09T23:58:53Z', '2026-12-10T03:45:49Z'),
    ).toBe(
      'and(programado_para.is.null,created_at.gte."2026-12-09T23:58:53Z",created_at.lte."2026-12-10T03:45:49Z"),' +
        'and(programado_para.gte."2026-12-09T23:58:53Z",programado_para.lte."2026-12-10T03:45:49Z")',
    );
  });

  it('con el turno abierto no pone tope', () => {
    expect(filtroRangoTurno('2026-12-09T23:58:53Z', null)).toBe(
      'and(programado_para.is.null,created_at.gte."2026-12-09T23:58:53Z"),' +
        'and(programado_para.gte."2026-12-09T23:58:53Z")',
    );
  });
});
