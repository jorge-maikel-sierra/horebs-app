import { esAptaWhatsapp, imagenAptaWhatsapp } from './imagen-whatsapp';

function respuesta(tipo: string, bytes: number, status = 200): Response {
  return new Response(null, {
    status,
    headers: { 'content-type': tipo, 'content-length': String(bytes) },
  });
}

describe('esAptaWhatsapp', () => {
  it.each([
    ['PNG de 2 MB', respuesta('image/png', 2_000_000), true],
    ['JPEG de 5 MB justos', respuesta('image/jpeg', 5 * 1024 * 1024), true],
    ['PNG de 8 MB', respuesta('image/png', 8_380_554), false],
    ['WebP', respuesta('image/webp', 100_000), false],
    ['un 404', respuesta('image/png', 100, 404), false],
  ])('%s → %s', (_caso, res, esperada) => {
    expect(esAptaWhatsapp(res)).toBe(esperada);
  });
});

describe('imagenAptaWhatsapp', () => {
  it('consulta una vez y recuerda la respuesta', async () => {
    const consultar = jest
      .fn()
      .mockResolvedValue(respuesta('image/png', 1_000_000));
    await expect(
      imagenAptaWhatsapp('https://f/a.png', consultar, 0),
    ).resolves.toBe(true);
    await expect(
      imagenAptaWhatsapp('https://f/a.png', consultar, 1),
    ).resolves.toBe(true);
    expect(consultar).toHaveBeenCalledTimes(1);
  });

  it('si la consulta falla, sale sin foto', async () => {
    const consultar = jest.fn().mockRejectedValue(new Error('timeout'));
    await expect(
      imagenAptaWhatsapp('https://f/b.png', consultar, 0),
    ).resolves.toBe(false);
  });
});
