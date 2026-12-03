import {
  limiteRetencionMedia,
  maxBytesMedia,
  mimeSeguro,
  rutaMedia,
} from './archivos-chat';
import { mediaDe } from './parseo-webhook';

describe('archivos del chat', () => {
  it('limpia los parámetros del mime y no confía en tipos desconocidos', () => {
    expect(mimeSeguro('audio/ogg; codecs=opus')).toBe('audio/ogg');
    expect(mimeSeguro('text/html')).toBe('application/octet-stream');
  });

  it('arma la ruta por conversación y mensaje', () => {
    expect(rutaMedia('cv', 'm1', 'image/jpeg')).toBe('cv/m1.jpg');
    expect(rutaMedia('cv', 'm1', 'application/octet-stream')).toBe('cv/m1.bin');
  });

  it('el video admite 16 MB y lo demás 10', () => {
    expect(maxBytesMedia('video')).toBe(16 * 1024 * 1024);
    expect(maxBytesMedia('imagen')).toBe(10 * 1024 * 1024);
  });

  it('los archivos vencen a los 90 días', () => {
    expect(limiteRetencionMedia(new Date('2026-12-02T00:00:00.000Z'))).toBe(
      '2026-09-03T00:00:00.000Z',
    );
  });
});

describe('mediaDe: video y sticker de WhatsApp', () => {
  const base = { from: '57300' };

  it('reconoce el video con su leyenda', () => {
    expect(
      mediaDe({ ...base, type: 'video', video: { id: 'v', caption: 'mira' } }),
    ).toEqual({ id: 'v', tipo: 'video', texto: '🎬 Video: mira' });
  });

  it('reconoce el sticker', () => {
    expect(
      mediaDe({ ...base, type: 'sticker', sticker: { id: 's' } })?.tipo,
    ).toBe('sticker');
  });
});
