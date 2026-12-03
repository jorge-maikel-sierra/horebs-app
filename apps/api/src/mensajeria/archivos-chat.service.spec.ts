import { NotFoundException } from '@nestjs/common';
import { ArchivosChatService } from './archivos-chat.service';
import type { MensajeConversacion } from './conversaciones.tipos';

const mensaje = { id: 'm1', conversacion_id: 'cv' } as MensajeConversacion;

function crear(fila: unknown = null) {
  const upload = jest.fn().mockResolvedValue({ error: null });
  const createSignedUrl = jest
    .fn()
    .mockResolvedValue({ data: { signedUrl: 'https://firmada' }, error: null });
  const update = jest.fn(() => ({
    eq: () => Promise.resolve({ error: null }),
  }));
  const tabla = {
    update,
    select: () => ({
      eq: () => ({
        maybeSingle: () => Promise.resolve({ data: fila, error: null }),
      }),
    }),
  };
  const supabase = {
    getClient: () => ({
      from: () => tabla,
      storage: { from: () => ({ upload, createSignedUrl }) },
    }),
  };
  const metaGraph = {
    descargarMedia: () =>
      Promise.resolve({
        datos: Buffer.from('a'),
        mime: 'audio/ogg; codecs=opus',
      }),
  };
  const servicio = new ArchivosChatService(
    supabase as never,
    metaGraph as never,
  );
  return { servicio, upload, update };
}

describe('ArchivosChatService', () => {
  it('sube el archivo y lo liga al mensaje', async () => {
    const { servicio, upload, update } = crear();

    await servicio.guardar(mensaje, { id: 'media-1', tipo: 'audio' });

    expect(upload).toHaveBeenCalledWith('cv/m1.ogg', expect.any(Buffer), {
      contentType: 'audio/ogg',
      upsert: true,
    });
    expect(update).toHaveBeenCalledWith({
      media_tipo: 'audio',
      media_path: 'cv/m1.ogg',
      media_mime: 'audio/ogg',
    });
  });

  it('firma la URL del archivo guardado', async () => {
    const { servicio } = crear({
      media_tipo: 'imagen',
      media_path: 'cv/m1.jpg',
      media_mime: 'image/jpeg',
    });

    await expect(servicio.medioDeMensaje('m1')).resolves.toEqual({
      url: 'https://firmada',
      mime: 'image/jpeg',
      tipo: 'imagen',
    });
  });

  it('sin archivo responde 404', async () => {
    const { servicio } = crear({ media_tipo: 'imagen', media_path: null });

    await expect(servicio.medioDeMensaje('m1')).rejects.toThrow(
      NotFoundException,
    );
  });
});
