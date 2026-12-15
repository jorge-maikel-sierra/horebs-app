import {
  BOTON_NOVENA,
  BOTONES_SALUDO,
  esTemporadaNovena,
  TEXTO_NOVENA,
} from './textos-whatsapp';

describe('pizza para la novena (15 dic 2026)', () => {
  it('el saludo abre con el botón de la novena y no pasa de 3 botones', () => {
    expect(BOTONES_SALUDO[0]).toEqual({
      id: BOTON_NOVENA,
      titulo: 'Pizza para la novena',
    });
    expect(BOTONES_SALUDO.length).toBeLessThanOrEqual(3);
    for (const b of BOTONES_SALUDO)
      expect(b.titulo.length).toBeLessThanOrEqual(20);
  });

  it.each([
    ['2026-12-15T22:00:00Z', true],
    ['2026-12-25T04:59:00Z', true], // 24 dic, 11:59 p. m. en Colombia
    ['2026-12-25T05:00:00Z', false], // ya es 25 en Colombia
    ['2026-11-30T23:00:00Z', false],
  ])('%s → %s', (iso, esperado) => {
    expect(esTemporadaNovena(new Date(iso))).toBe(esperado);
  });

  it('no promete tiempos ni precios', () => {
    expect(TEXTO_NOVENA).not.toMatch(/minuto|\$/);
  });
});
