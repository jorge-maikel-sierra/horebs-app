import { armarResultadoTotal, costoNomina } from './resultado-total';
import type { EconomiaDto } from '../marketing/marketing.tipos';

const economia = {
  ventas_productos: 10000000,
  utilidad_bruta: 6000000,
  cobertura_costos: 100,
} as EconomiaDto;

describe('resultado total', () => {
  it('resta nómina, publicidad y gastos fijos de la utilidad bruta', () => {
    const r = armarResultadoTotal({
      rango: { desde: '2026-12-01', hasta: '2026-12-31' },
      economia,
      nomina: 2000000,
      publicidad: 500000,
      gastosFijos: { items: [], total: 1780000 },
    });
    expect(r.costo_productos).toBe(4000000);
    expect(r.utilidad_neta).toBe(1720000);
    expect(r.margen_neto_pct).toBe(17.2);
  });

  it('la utilidad neta puede ser negativa', () => {
    const r = armarResultadoTotal({
      rango: { desde: '2026-12-01', hasta: '2026-12-02' },
      economia: { ...economia, ventas_productos: 0, utilidad_bruta: 0 },
      nomina: 0,
      publicidad: 0,
      gastosFijos: { items: [], total: 100 },
    });
    expect(r.utilidad_neta).toBe(-100);
    expect(r.margen_neto_pct).toBeNull();
  });

  it('costoNomina reparte el sueldo semanal por día esperado', () => {
    const fila = { nomina_semanas: { monto_base: 600000, dias_esperados: 6 } };
    expect(costoNomina([fila, fila, { nomina_semanas: null }])).toBe(200000);
  });
});
