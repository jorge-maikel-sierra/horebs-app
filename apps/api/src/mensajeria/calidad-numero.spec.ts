import {
  calidadPermiteEnviar,
  consultarCalidadNumero,
  leerCalidad,
  textoPausaCalidad,
} from './calidad-numero';

describe('calidad del número del bot', () => {
  it('solo verde o sin calificación permiten enviar', () => {
    expect(calidadPermiteEnviar('GREEN')).toBe(true);
    expect(calidadPermiteEnviar('UNKNOWN')).toBe(true);
    expect(calidadPermiteEnviar('YELLOW')).toBe(false);
    expect(calidadPermiteEnviar('RED')).toBe(false);
  });

  it('lee quality_rating de la respuesta de Meta', () => {
    expect(leerCalidad({ quality_rating: 'YELLOW', id: '1' })).toBe('YELLOW');
    expect(leerCalidad({ quality_rating: 'MORADO' })).toBeNull();
    expect(leerCalidad(null)).toBeNull();
  });

  it('un error de red o de Meta devuelve null', async () => {
    global.fetch = jest.fn(() =>
      Promise.resolve({ ok: false }),
    ) as unknown as typeof fetch;
    await expect(consultarCalidadNumero('v21.0', 'n', 't')).resolves.toBeNull();
    global.fetch = jest.fn(() => Promise.reject(new Error('red')));
    await expect(consultarCalidadNumero('v21.0', 'n', 't')).resolves.toBeNull();
  });

  it('pide solo el campo de calidad del número', async () => {
    const fetchMock = jest.fn(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ quality_rating: 'GREEN' }),
      }),
    );
    global.fetch = fetchMock as unknown as typeof fetch;
    await expect(consultarCalidadNumero('v21.0', '123', 'tok')).resolves.toBe(
      'GREEN',
    );
    expect(fetchMock).toHaveBeenCalledWith(
      'https://graph.facebook.com/v21.0/123?fields=quality_rating',
      { headers: { Authorization: 'Bearer tok' } },
    );
  });

  it('el aviso dice el color y cómo volver a encender', () => {
    expect(textoPausaCalidad('RED')).toContain('roja');
    expect(textoPausaCalidad('YELLOW')).toContain('amarilla');
    expect(textoPausaCalidad('YELLOW')).toContain('reactivacion_activa');
  });
});
