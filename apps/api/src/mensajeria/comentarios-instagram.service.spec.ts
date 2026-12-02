import { ServiceUnavailableException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { ComentariosInstagramService } from './comentarios-instagram.service';

function crear(
  valores: Record<string, string> = {
    MESSENGER_PAGE_ACCESS_TOKEN: 'tok',
    INSTAGRAM_ACCOUNT_ID: '999',
  },
): ComentariosInstagramService {
  const config = {
    get: (clave: string) => new Map(Object.entries(valores)).get(clave),
  } as unknown as ConfigService;
  return new ComentariosInstagramService(config);
}

function responder(cuerpo: unknown, ok = true, status = 200): void {
  global.fetch = jest.fn().mockResolvedValue({
    ok,
    status,
    json: () => Promise.resolve(cuerpo),
    text: () => Promise.resolve(JSON.stringify(cuerpo)),
  });
}

function ultimaLlamada(): { url: string; init: RequestInit } {
  const [url, init] = (global.fetch as jest.Mock).mock.calls[0] as [
    URL,
    RequestInit,
  ];
  return { url: url.toString(), init };
}

describe('ComentariosInstagramService', () => {
  const original = global.fetch;
  afterEach(() => {
    global.fetch = original;
  });

  it('lista las publicaciones recientes de la cuenta con el token de la Page', async () => {
    responder({ data: [{ id: '1', caption: 'hola' }] });
    const res = await crear().listarPublicaciones();
    const { url, init } = ultimaLlamada();
    expect(url).toContain('/999/media?');
    expect(url).toContain('limit=10');
    expect((init.headers as Record<string, string>).Authorization).toBe(
      'Bearer tok',
    );
    expect(res[0].descripcion).toBe('hola');
  });

  it('comenta una publicación', async () => {
    responder({ id: '55' });
    await expect(crear().comentar('1', 'Gracias')).resolves.toEqual({
      id: '55',
    });
    const { url, init } = ultimaLlamada();
    expect(url).toMatch(/\/1\/comments$/);
    expect(init.method).toBe('POST');
    expect(init.body).toBe(JSON.stringify({ message: 'Gracias' }));
  });

  it('responde un comentario', async () => {
    responder({ id: '56' });
    await crear().responder('10', 'Hola');
    expect(ultimaLlamada().url).toMatch(/\/10\/replies$/);
  });

  it('oculta y devuelve el estado', async () => {
    responder({ success: true });
    await expect(crear().ocultar('10', true)).resolves.toEqual({
      id: '10',
      oculto: true,
    });
    expect(ultimaLlamada().init.body).toBe(JSON.stringify({ hide: true }));
  });

  it('elimina con DELETE', async () => {
    responder({ success: true });
    await crear().eliminar('10');
    expect(ultimaLlamada().init.method).toBe('DELETE');
  });

  it('un error de Graph sale como 503 sin filtrar el detalle', async () => {
    responder({ error: { message: 'token secreto' } }, false, 400);
    await expect(crear().eliminar('10')).rejects.toThrow(
      'Instagram rechazó la operación sobre el comentario.',
    );
  });

  it('sin token o sin cuenta responde 503', async () => {
    await expect(crear({}).eliminar('10')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    await expect(
      crear({ MESSENGER_PAGE_ACCESS_TOKEN: 'tok' }).listarPublicaciones(),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
});
