import { armarFidelidad, armarReputacion } from './marketing-reputacion';

describe('armarReputacion', () => {
  it('separa las reseñas nuevas y mide la demora en responder', () => {
    const r = armarReputacion(
      [
        {
          estrellas: 5,
          creada_en: '2026-11-10T10:00:00Z',
          estado: 'respondida',
          respondida_en: '2026-11-10T14:00:00Z',
        },
        {
          estrellas: 2,
          creada_en: '2026-11-12T10:00:00Z',
          estado: 'para_revisar',
          respondida_en: null,
        },
        {
          estrellas: 5,
          creada_en: '2026-01-01T10:00:00Z',
          estado: 'respondida',
          respondida_en: null,
        },
      ],
      {
        inicio: Date.parse('2026-11-01T00:00:00Z'),
        corte: Date.parse('2026-11-30T00:00:00Z'),
        pedidos: 100,
      },
    );
    expect(r).toEqual({
      total: 3,
      promedio: 4,
      nuevas: 2,
      promedio_nuevas: 3.5,
      negativas_nuevas: 1,
      respondidas_pct: 66.7,
      horas_respuesta_mediana: 4,
      nuevas_por_100_pedidos: 2,
    });
  });
});

describe('armarFidelidad', () => {
  const saldo = { minimo_canje: 100, clientes_con_saldo_canjeable: 3 };

  it('suma ganados y canjeados sin importar el signo', () => {
    expect(
      armarFidelidad(
        [
          { tipo: 'ganado', puntos: 200 },
          { tipo: 'canjeado', puntos: -50 },
          { tipo: 'ajuste', puntos: 999 },
        ],
        saldo,
      ),
    ).toEqual({
      puntos_ganados: 200,
      puntos_canjeados: 50,
      canje_pct: 25,
      ...saldo,
    });
  });

  it('sin puntos ganados no hay tasa de canje', () => {
    expect(armarFidelidad([], saldo).canje_pct).toBeNull();
  });
});
