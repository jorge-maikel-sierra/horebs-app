import { cajaEsperada, filtroRangoTurno, sumarVentas } from './resumen-ventas';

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
      domicilios_pagados: 0,
      pago_domiciliarios: 0,
      pago_domiciliarios_efectivo: 0,
      pago_domiciliarios_transferencia: 0,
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

describe('pago mixto', () => {
  it('reparte el pedido entre efectivo y transferencia', () => {
    const resumen = sumarVentas([
      {
        canal: 'pos',
        metodo_pago: 'mixto',
        total: '40000',
        pago_efectivo: '15000',
        pago_transferencia: '25000',
      },
      { canal: 'pos', metodo_pago: 'efectivo', total: 10000 },
    ]);
    expect(resumen.total_efectivo).toBe(25000);
    expect(resumen.total_transferencia).toBe(25000);
    expect(resumen.total_ventas).toBe(50000);
    expect(resumen.cantidad_ventas).toBe(2);
  });

  it('el domicilio de un mixto cuenta del lado del efectivo', () => {
    const resumen = sumarVentas(
      [
        {
          canal: 'pos',
          modalidad: 'domicilio',
          metodo_pago: 'mixto',
          total: 40000,
          costo_domicilio: 5000,
        },
      ],
      5000,
    );
    expect(resumen.pago_domiciliarios_efectivo).toBe(5000);
    expect(resumen.pago_domiciliarios_transferencia).toBe(0);
  });

  it('sin las partes guardadas lo parte por la mitad', () => {
    const resumen = sumarVentas([
      { canal: 'web', metodo_pago: 'mixto', total: 30000 },
    ]);
    expect(resumen.total_efectivo).toBe(15000);
    expect(resumen.total_transferencia).toBe(15000);
  });
});

describe('pago del domiciliario', () => {
  const pedidos = [
    {
      canal: 'pos',
      modalidad: 'domicilio',
      metodo_pago: 'efectivo',
      total: 30000,
    },
    {
      canal: 'whatsapp',
      modalidad: 'domicilio',
      metodo_pago: 'efectivo',
      total: 50000,
    },
    {
      canal: 'pos',
      modalidad: 'domicilio',
      metodo_pago: 'transferencia',
      total: 40000,
    },
    { canal: 'pos', modalidad: 'local', metodo_pago: 'efectivo', total: 20000 },
  ];

  it('descuenta del cajón todo domicilio, también el pagado por transferencia', () => {
    const resumen = sumarVentas(pedidos, 5000);
    expect(resumen.domicilios_pagados).toBe(3);
    expect(resumen.pago_domiciliarios).toBe(15000);
    expect(resumen.pago_domiciliarios_efectivo).toBe(10000);
    expect(resumen.pago_domiciliarios_transferencia).toBe(5000);
    expect(cajaEsperada(2000, resumen)).toBe(2000 + 100000 - 15000);
  });

  it('con pago en cero la caja esperada es base más efectivo', () => {
    expect(cajaEsperada(2000, sumarVentas(pedidos, 0))).toBe(102000);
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

describe('ventas del POS por cobrar', () => {
  it('no entran a la caja hasta que se cobran, pero otros canales con pago pendiente sí', () => {
    const resumen = sumarVentas([
      {
        canal: 'pos',
        metodo_pago: 'efectivo',
        total: 20000,
        pago_estado: 'pendiente',
      },
      {
        canal: 'pos',
        metodo_pago: 'efectivo',
        total: 10000,
        pago_estado: 'pagado',
      },
      {
        canal: 'pos',
        metodo_pago: 'efectivo',
        total: 5000,
        pago_estado: 'no_aplica',
      },
      {
        canal: 'whatsapp',
        metodo_pago: 'tarjeta',
        total: 30000,
        pago_estado: 'pendiente',
      },
    ]);

    expect(resumen.total_efectivo).toBe(15000);
    expect(resumen.total_tarjeta).toBe(30000);
    expect(resumen.cantidad_ventas).toBe(3);
  });

  it('un domicilio de zona lejana se descuenta completo; uno en cero o menor paga el piso', () => {
    const base = {
      canal: 'pos',
      modalidad: 'domicilio',
      metodo_pago: 'efectivo',
      total: 30000,
    };
    const resumen = sumarVentas(
      [
        { ...base, costo_domicilio: '7000.00' },
        { ...base, costo_domicilio: '10000.00' },
        { ...base, costo_domicilio: '5000.00' },
        { ...base, costo_domicilio: '0.00' },
        { ...base },
      ],
      5000,
    );
    expect(resumen.pago_domiciliarios).toBe(7000 + 10000 + 5000 + 5000 + 5000);
    expect(
      sumarVentas([{ ...base, costo_domicilio: 7000 }], 0).pago_domiciliarios,
    ).toBe(0);
  });
});
