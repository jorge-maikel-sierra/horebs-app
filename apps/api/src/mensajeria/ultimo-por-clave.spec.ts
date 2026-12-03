import { UltimoPorClave } from './ultimo-por-clave';

describe('UltimoPorClave', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('de una ráfaga con la misma clave corre solo la última, al final de la espera', () => {
    const corridas: string[] = [];
    const ultimo = new UltimoPorClave(1000);

    ultimo.programar('p-1', () => corridas.push('horno'));
    jest.advanceTimersByTime(500);
    ultimo.programar('p-1', () => corridas.push('en camino'));
    jest.advanceTimersByTime(500);
    ultimo.programar('p-1', () => corridas.push('entregado'));
    jest.advanceTimersByTime(999);
    expect(corridas).toEqual([]);

    jest.advanceTimersByTime(1);
    expect(corridas).toEqual(['entregado']);
    expect(ultimo.enEspera).toBe(0);
  });

  it('claves distintas no se pisan', () => {
    const corridas: string[] = [];
    const ultimo = new UltimoPorClave(1000);

    ultimo.programar('p-1', () => corridas.push('p-1'));
    ultimo.programar('p-2', () => corridas.push('p-2'));
    jest.advanceTimersByTime(1000);

    expect(corridas.sort()).toEqual(['p-1', 'p-2']);
  });

  it('cambios separados por más de la espera salen los dos', () => {
    const corridas: string[] = [];
    const ultimo = new UltimoPorClave(1000);

    ultimo.programar('p-1', () => corridas.push('en camino'));
    jest.advanceTimersByTime(1000);
    ultimo.programar('p-1', () => corridas.push('entregado'));
    jest.advanceTimersByTime(1000);

    expect(corridas).toEqual(['en camino', 'entregado']);
  });
});
