import { tocaVolverAlBot } from './retorno-al-bot';

// 3 dic 2026, 8:00 p.m. en Bogotá.
const AHORA = new Date('2026-12-04T01:00:00.000Z');
const hace = (minutos: number): string =>
  new Date(AHORA.getTime() - minutos * 60_000).toISOString();

describe('tocaVolverAlBot', () => {
  it('vuelve al bot cuando el equipo atendió y van 30 minutos sin mensajes', () => {
    expect(
      tocaVolverAlBot(
        [
          { direccion: 'entrante', created_at: hace(31) },
          { direccion: 'saliente_humano', created_at: hace(33) },
        ],
        AHORA,
      ),
    ).toBe(true);
  });

  it('no vuelve mientras la conversación sigue activa', () => {
    expect(
      tocaVolverAlBot(
        [
          { direccion: 'entrante', created_at: hace(5) },
          { direccion: 'saliente_humano', created_at: hace(40) },
        ],
        AHORA,
      ),
    ).toBe(false);
  });

  it('no vuelve si nadie del equipo contestó: ese chat sigue esperando a una persona', () => {
    expect(
      tocaVolverAlBot(
        [
          { direccion: 'saliente_bot', created_at: hace(45) },
          { direccion: 'entrante', created_at: hace(46) },
        ],
        AHORA,
      ),
    ).toBe(false);
  });

  it('una respuesta del equipo de hace más de 6 horas no cuenta', () => {
    expect(
      tocaVolverAlBot(
        [
          { direccion: 'entrante', created_at: hace(60) },
          { direccion: 'saliente_humano', created_at: hace(7 * 60) },
        ],
        AHORA,
      ),
    ).toBe(false);
  });

  it('sin mensajes no hace nada', () => {
    expect(tocaVolverAlBot([], AHORA)).toBe(false);
  });
});
