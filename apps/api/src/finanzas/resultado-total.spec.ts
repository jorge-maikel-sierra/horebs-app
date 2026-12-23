import {
  armarResultadoTotal,
  costoDeInsumos,
  costoNomina,
} from './resultado-total';
import type { EconomiaDto } from '../marketing/marketing.tipos';

const economia = {
  ventas: 11000000,
  domicilios: 1000000,
  ventas_productos: 10000000,
  utilidad_bruta: 6000000,
  cobertura_costos: 100,
} as EconomiaDto;

describe('resultado total', () => {
  it('resta nómina, publicidad y gastos fijos de la utilidad bruta', () => {
    const r = armarResultadoTotal({
      rango: { desde: '2026-12-01', hasta: '2026-12-31' },
      economia,
      insumos: { costo: 4000000, ventas_sin_costo: 0 },
      nomina: 2000000,
      publicidad: 500000,
      gastosFijos: { modo: 'mes_completo', items: [], total: 1780000 },
    });
    expect(r.costo_productos).toBe(4000000);
    expect(r.ventas_totales).toBe(r.ventas_productos + r.domicilios);
    expect(r.utilidad_neta).toBe(1720000);
    expect(r.margen_neto_pct).toBe(17.2);
  });

  it('la utilidad neta puede ser negativa', () => {
    const r = armarResultadoTotal({
      rango: { desde: '2026-12-01', hasta: '2026-12-02' },
      economia: { ...economia, ventas_productos: 0, utilidad_bruta: 0 },
      insumos: { costo: 0, ventas_sin_costo: 0 },
      nomina: 0,
      publicidad: 0,
      gastosFijos: { modo: 'por_dias', items: [], total: 100 },
    });
    expect(r.utilidad_neta).toBe(-100);
    expect(r.margen_neto_pct).toBeNull();
  });

  it('costoNomina reparte el sueldo semanal por día esperado', () => {
    const fila = { nomina_semanas: { monto_base: 600000, dias_esperados: 6 } };
    expect(costoNomina([fila, fila, { nomina_semanas: null }])).toBe(200000);
  });
});

describe('costoDeInsumos', () => {
  const linea = (subtotal: number, cantidad: number, costo: number | null) => ({
    subtotal,
    cantidad,
    variantes_producto: costo === null ? null : { costo },
  });

  it('resta el costo de las líneas con costo aunque otra del pedido no lo tenga', () => {
    const pedido = {
      estado: 'entregado',
      items_pedido: [linea(30000, 2, 5000), linea(10000, 1, null)],
    } as never;
    expect(costoDeInsumos([pedido])).toEqual({
      costo: 10000,
      ventas_sin_costo: 10000,
    });
  });

  it('ignora los pedidos cancelados', () => {
    const pedido = {
      estado: 'cancelado',
      items_pedido: [linea(30000, 2, 5000)],
    } as never;
    expect(costoDeInsumos([pedido])).toEqual({ costo: 0, ventas_sin_costo: 0 });
  });
});
