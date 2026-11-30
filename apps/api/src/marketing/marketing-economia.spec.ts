import { armarDemanda, armarEconomia } from './marketing-economia';

const pedido = (estado: string, costo: number | null) => ({
  total: 45_000,
  estado,
  created_at: '2026-11-25T19:00:00-05:00',
  costo_domicilio: 5000,
  descuento_puntos: null,
  items_pedido: [
    { cantidad: 2, subtotal: 40_000, variantes_producto: { costo } },
  ],
});

describe('armarEconomia', () => {
  it('separa cancelados y calcula la utilidad por pedido', () => {
    const e = armarEconomia([
      pedido('entregado', 6000),
      pedido('cancelado', 6000),
    ]);
    expect(e).toMatchObject({
      pedidos: 1,
      cancelados: 1,
      cancelacion_pct: 50,
      ventas: 45_000,
      domicilios: 5000,
      articulos_por_pedido: 2,
      utilidad_bruta: 28_000,
      margen_pct: 70,
      utilidad_por_pedido: 28_000,
    });
  });

  it('sin costos no hay margen ni utilidad por pedido', () => {
    const e = armarEconomia([pedido('entregado', null)]);
    expect(e.margen_pct).toBeNull();
    expect(e.utilidad_por_pedido).toBeNull();
  });
});

describe('armarDemanda', () => {
  // 25 nov 2026 es miércoles. 03:30 UTC del 26 sigue siendo el 25 en Bogotá.
  const demanda = armarDemanda(
    [
      { total: 10_000, creado_en: '2026-11-26T03:30:00Z' },
      { total: 20_000, creado_en: '2026-11-27T19:00:00-05:00' },
      { total: 99_000, creado_en: '2026-11-01T19:00:00-05:00' },
    ],
    { desde: '2026-11-25', hasta: '2026-11-27' },
  );

  it('agrupa por día y hora de Bogotá, sin lo de fuera del rango', () => {
    expect(demanda.por_dia_semana[3]).toMatchObject({
      pedidos: 1,
      fechas: 1,
      ventas: 10_000,
    });
    expect(demanda.por_hora).toEqual([
      { hora: 19, pedidos: 1 },
      { hora: 22, pedidos: 1 },
    ]);
  });

  it('compara los días con descuento contra el resto', () => {
    expect(demanda.promo).toEqual({
      pedidos_por_dia_promo: 0.5,
      pedidos_por_dia_resto: 1,
    });
  });
});
