import { claveCtwa, ctwaVigente } from './conversiones-whatsapp';

const AHORA = new Date('2026-12-04T03:00:00.000Z');
const DIA_MS = 86_400_000;

describe('ctwaVigente', () => {
  it('vale dentro de los 7 días del clic', () => {
    const hace6Dias = new Date(AHORA.getTime() - 6 * DIA_MS).toISOString();
    expect(ctwaVigente(hace6Dias, AHORA)).toBe(true);
  });

  it('vence a los 7 días', () => {
    const hace7Dias = new Date(AHORA.getTime() - 7 * DIA_MS).toISOString();
    expect(ctwaVigente(hace7Dias, AHORA)).toBe(false);
  });

  it('sin fecha de captura no cuenta', () => {
    expect(ctwaVigente(null, AHORA)).toBe(false);
  });
});

describe('claveCtwa', () => {
  it('es un uuid estable por clic', () => {
    expect(claveCtwa('CLID-1')).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
    );
    expect(claveCtwa('CLID-1')).toBe(claveCtwa('CLID-1'));
    expect(claveCtwa('CLID-1')).not.toBe(claveCtwa('CLID-2'));
  });
});
