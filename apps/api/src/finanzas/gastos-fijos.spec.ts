import { BadRequestException } from '@nestjs/common';
import {
  ESQUEMA_GASTO_FIJO,
  GASTOS_FIJOS_INICIALES,
  gastosFijosDelRango,
  leerGastosFijos,
  validarGastosFijos,
} from './gastos-fijos';
import { validarObjeto } from '../common/validacion';

describe('gastos fijos', () => {
  it('arranca con arriendo, gas, luz e internet del celular confirmados por el dueño', () => {
    expect(GASTOS_FIJOS_INICIALES.map((g) => g.monto_mensual)).toEqual([
      900000, 180000, 700000, 70000,
    ]);
  });

  it('un mes completo cobra el monto entero', () => {
    const r = gastosFijosDelRango(
      GASTOS_FIJOS_INICIALES,
      '2026-12-01',
      '2026-12-31',
    );
    expect(r.total).toBe(1850000);
  });

  it('el mes en curso (desde el día 1) cobra el mensual entero', () => {
    const r = gastosFijosDelRango(
      [{ id: 'a', nombre: 'A', monto_mensual: 900000 }],
      '2026-12-01',
      '2026-12-18',
    );
    expect(r.modo).toBe('mes_completo');
    expect(r.items[0].monto_periodo).toBe(900000);
  });

  it('dos meses desde el día 1 cobran dos mensuales', () => {
    const r = gastosFijosDelRango(
      [{ id: 'a', nombre: 'A', monto_mensual: 900000 }],
      '2026-11-01',
      '2026-12-18',
    );
    expect(r.total).toBe(1800000);
  });

  it('un rango suelto de 15 días en un mes de 30 cobra la mitad', () => {
    const r = gastosFijosDelRango(
      [{ id: 'a', nombre: 'A', monto_mensual: 900000 }],
      '2026-11-02',
      '2026-11-16',
    );
    expect(r.modo).toBe('por_dias');
    expect(r.items[0].monto_periodo).toBe(450000);
  });

  it('un rango que cruza meses reparte por días de cada mes', () => {
    const r = gastosFijosDelRango(
      [{ id: 'a', nombre: 'A', monto_mensual: 310000 }],
      '2026-12-31',
      '2027-01-01',
    );
    expect(r.total).toBe(20000);
  });

  it('sin lista guardada o dañada usa la inicial', () => {
    expect(leerGastosFijos(null)).toBe(GASTOS_FIJOS_INICIALES);
    expect(leerGastosFijos('no es json')).toBe(GASTOS_FIJOS_INICIALES);
    expect(leerGastosFijos('{}')).toBe(GASTOS_FIJOS_INICIALES);
  });

  it('lee la lista guardada y descarta filas inválidas', () => {
    const crudo = JSON.stringify([
      { id: 'x', nombre: 'Internet', monto_mensual: 90000 },
      { id: 'y', nombre: '', monto_mensual: -5 },
    ]);
    expect(leerGastosFijos(crudo)).toHaveLength(1);
  });

  it('validar: asigna id a los nuevos y recorta el nombre', () => {
    const [g] = validarGastosFijos([
      { nombre: ' Internet ', monto_mensual: 90000 },
    ]);
    expect(g.id).toBeTruthy();
    expect(g.nombre).toBe('Internet');
  });

  it('validar: rechaza lista inválida o líneas con error', () => {
    expect(() => validarGastosFijos('x')).toThrow(BadRequestException);
    expect(() =>
      validarGastosFijos([{ nombre: 'A', monto_mensual: -1 }]),
    ).toThrow(BadRequestException);
  });

  it('esquema: válido, inválido y campo desconocido', () => {
    expect(
      validarObjeto(ESQUEMA_GASTO_FIJO, { nombre: 'A', monto_mensual: 1 }),
    ).toEqual([]);
    expect(validarObjeto(ESQUEMA_GASTO_FIJO, { nombre: 'A' })).not.toEqual([]);
    expect(
      validarObjeto(ESQUEMA_GASTO_FIJO, {
        nombre: 'A',
        monto_mensual: 1,
        extra: 1,
      }),
    ).not.toEqual([]);
  });
});
