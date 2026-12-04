import { puedeOfrecerLoMismo } from './recompra-social';

const AHORA = new Date('2026-12-03T23:00:00Z');
const HORA = 60 * 60 * 1000;

describe('puedeOfrecerLoMismo', () => {
  it('sin pedido anterior no hay nada que repetir', () => {
    expect(puedeOfrecerLoMismo(null, AHORA)).toBe(false);
  });

  it('un pedido de hace menos de 6 horas sigue en curso: no se ofrece otro', () => {
    expect(
      puedeOfrecerLoMismo(new Date(AHORA.getTime() - 5 * HORA), AHORA),
    ).toBe(false);
  });

  it('desde las 6 horas se ofrece', () => {
    expect(
      puedeOfrecerLoMismo(new Date(AHORA.getTime() - 6 * HORA), AHORA),
    ).toBe(true);
  });
});
