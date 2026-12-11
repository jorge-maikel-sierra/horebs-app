import { ServiceUnavailableException } from '@nestjs/common';
import { MailService } from './mail.service';

type Privado = {
  enviarPorResend(correo: {
    to: string;
    subject: string;
    text: string;
    html?: string;
  }): Promise<void>;
};

function servicio(): Privado {
  const svc = Object.create(MailService.prototype) as MailService;
  Object.assign(svc, { apiKey: 're_clave', remitente: 'Horebs <a@b.co>' });
  return svc as unknown as Privado;
}

describe('MailService.enviarPorResend', () => {
  const fetchOriginal = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = fetchOriginal;
  });

  function responder(respuesta: Response) {
    const fetchMock = jest
      .fn<Promise<Response>, [string, RequestInit]>()
      .mockResolvedValue(respuesta);
    globalThis.fetch = fetchMock;
    return fetchMock;
  }

  it('manda el correo con remitente, destino y la clave en el header', async () => {
    const fetchMock = responder(new Response('{}', { status: 200 }));
    await servicio().enviarPorResend({
      to: 'x@y.co',
      subject: 'Hola',
      text: 'Cuerpo',
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://api.resend.com/emails');
    expect((init.headers as Record<string, string>).Authorization).toBe(
      'Bearer re_clave',
    );
    const cuerpo = JSON.parse(init.body as string) as Record<string, string>;
    expect(cuerpo).toMatchObject({
      from: 'Horebs <a@b.co>',
      to: 'x@y.co',
      subject: 'Hola',
      text: 'Cuerpo',
    });
    // Un aviso de solo texto sale con el marco de la marca.
    expect(cuerpo.html).toContain('Pizzería Horebs');
    expect(cuerpo.html).toContain('Cuerpo');
  });

  it('un fragmento HTML se envuelve y un documento completo se respeta', async () => {
    const fetchMock = responder(new Response('{}', { status: 200 }));
    const envio = (html: string) =>
      servicio().enviarPorResend({
        to: 'x@y.co',
        subject: 'Hola',
        text: 'Cuerpo',
        html,
      });
    await envio('<p>Fragmento</p>');
    await envio('<!doctype html><html>propio</html>');
    const [primero, segundo] = fetchMock.mock.calls.map(
      ([, init]) => (JSON.parse(init.body as string) as { html: string }).html,
    );
    expect(primero).toContain('<p>Fragmento</p>');
    expect(primero).toContain('Pizzería Horebs');
    expect(segundo).toBe('<!doctype html><html>propio</html>');
  });

  it('si Resend responde con error lanza 503 con el motivo', async () => {
    responder(new Response('dominio no verificado', { status: 403 }));
    const envio = servicio().enviarPorResend({
      to: 'x@y.co',
      subject: 'Hola',
      text: 'Cuerpo',
    });
    await expect(envio).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(envio).rejects.toThrow(/403.*dominio no verificado/);
  });
});

describe('MailService: avisos de domicilio a los correos activos', () => {
  const fetchOriginal = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = fetchOriginal;
  });

  function servicioConCorreos(correos: string[]) {
    const eq = jest.fn().mockReturnValue({
      returns: () =>
        Promise.resolve({
          data: correos.map((correo) => ({ correo })),
          error: null,
        }),
    });
    const from = jest.fn().mockReturnValue({ select: () => ({ eq }) });
    const svc = Object.create(MailService.prototype) as MailService;
    Object.assign(svc, {
      apiKey: 're_clave',
      remitente: 'Horebs <a@b.co>',
      logger: { warn: jest.fn(), error: jest.fn() },
      supabase: { getClient: () => ({ from }) },
    });
    const fetchMock = jest
      .fn<Promise<Response>, [string, RequestInit]>()
      .mockResolvedValue(new Response('{}', { status: 200 }));
    globalThis.fetch = fetchMock;
    return { svc, from, eq, fetchMock };
  }

  const alerta = { pedidoId: 'p-1', motivoError: 'sin stock' };
  const esperarEnvio = () => new Promise((r) => setImmediate(r));

  it('le escribe solo a los domiciliarios con el interruptor encendido', async () => {
    const { svc, from, eq, fetchMock } = servicioConCorreos([
      'uno@c.co',
      'dos@c.co',
    ]);
    svc.enviarAlertaStockPendiente(alerta);
    await esperarEnvio();
    expect(from).toHaveBeenCalledWith('correos_domiciliarios');
    expect(eq).toHaveBeenCalledWith('activo', true);
    const cuerpo = JSON.parse(fetchMock.mock.calls[0][1].body as string) as {
      to: string[];
    };
    expect(cuerpo.to).toEqual(['uno@c.co', 'dos@c.co']);
  });

  it('si todos están pausados no manda nada', async () => {
    const { svc, fetchMock } = servicioConCorreos([]);
    svc.enviarAlertaStockPendiente(alerta);
    await esperarEnvio();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
