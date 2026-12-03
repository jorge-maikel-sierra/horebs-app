import type { ComprobantesService } from './comprobantes.service';
import type { ConversacionCompleta } from './conversaciones.tipos';
import type { GeminiService } from './gemini.service';
import {
  MENSAJE_AUDIO_NO_ENTENDIDO,
  MENSAJE_SOLO_TEXTO,
  MediaEntranteService,
} from './media-entrante.service';
import type { MetaGraphService } from './meta-graph.service';
import type { PedidoAbiertoService } from './pedido-abierto.service';
import type { EventoEntrante } from './parseo-webhook';
import {
  MENSAJE_ARCHIVO_RECIBIDO,
  MENSAJE_AUDIO_AL_EQUIPO,
} from './textos-whatsapp';

function evento(extra: Partial<EventoEntrante> = {}): EventoEntrante {
  return {
    canal: 'whatsapp',
    identificadorExterno: '573157861208',
    telefono: '573157861208',
    texto: '',
    procedenciaAnuncio: null,
    mensajeId: 'wamid.1',
    ...extra,
  };
}

const conversacion = (estado: 'bot' | 'derivado'): ConversacionCompleta =>
  ({ id: 'cv-1', estado }) as ConversacionCompleta;

interface Opciones {
  transcripcion?: string | null;
  falloDescarga?: boolean;
  comprobante?: boolean | Error;
  pedidoAbierto?: boolean;
}

function crearServicio(opciones: Opciones = {}) {
  const enviados: string[] = [];
  const procesados: unknown[] = [];
  const gemini = {
    transcribirAudio: () => Promise.resolve(opciones.transcripcion ?? null),
  };
  const metaGraph = {
    descargarMedia: () => {
      if (opciones.falloDescarga) return Promise.reject(new Error('404'));
      return Promise.resolve({ datos: Buffer.from('a'), mime: 'audio/ogg' });
    },
    enviarMensajeSesion: (_c: string, _id: string, texto: string) => {
      enviados.push(texto);
      return Promise.resolve();
    },
  };
  const derivados: string[] = [];
  const equipo = {
    avisar: (_ctx: unknown, texto: string) => {
      enviados.push(texto);
      return Promise.resolve();
    },
    derivar: (_ctx: unknown, texto: string) => {
      derivados.push(texto);
      return Promise.resolve();
    },
    hayPedidoAbiertoOReciente: () =>
      Promise.resolve(opciones.pedidoAbierto ?? false),
  };
  const comprobantes = {
    procesar: (datos: unknown) => {
      procesados.push(datos);
      if (opciones.comprobante instanceof Error) {
        return Promise.reject(opciones.comprobante);
      }
      return Promise.resolve(opciones.comprobante ?? false);
    },
  };
  const servicio = new MediaEntranteService(
    gemini as unknown as GeminiService,
    metaGraph as unknown as MetaGraphService,
    equipo as unknown as PedidoAbiertoService,
    comprobantes as unknown as ComprobantesService,
  );
  return { servicio, enviados, derivados, procesados };
}

describe('MediaEntranteService.transcribirNota', () => {
  it('una nota de voz se transcribe y sigue como texto escrito', async () => {
    const { servicio } = crearServicio({ transcripcion: 'una hawaiana' });
    const e = evento({ media: { id: 'm-1', tipo: 'audio' } });

    const historial = await servicio.transcribirNota(e);

    expect(historial).toBe('🎤 una hawaiana');
    expect(e.texto).toBe('una hawaiana');
    expect(e.media).toBeUndefined();
  });

  it('si no se puede transcribir, queda el evento como estaba', async () => {
    const sinTexto = crearServicio({ transcripcion: null });
    const sinDescarga = crearServicio({ falloDescarga: true });

    const e1 = evento({ media: { id: 'm-1', tipo: 'audio' } });
    const e2 = evento({ media: { id: 'm-2', tipo: 'audio' } });

    await expect(sinTexto.servicio.transcribirNota(e1)).resolves.toBe('');
    await expect(sinDescarga.servicio.transcribirNota(e2)).resolves.toBe('');
    expect(e1.media).toEqual({ id: 'm-1', tipo: 'audio' });
    expect(e2.media).toEqual({ id: 'm-2', tipo: 'audio' });
  });

  it('un mensaje sin audio no se toca', async () => {
    const { servicio } = crearServicio({ transcripcion: 'x' });

    await expect(
      servicio.transcribirNota(evento({ texto: 'hola' })),
    ).resolves.toBe('hola');
  });

  it('un audio de messenger o instagram también se transcribe', async () => {
    const { servicio } = crearServicio({ transcripcion: 'x' });

    await expect(
      servicio.transcribirNota(
        evento({
          canal: 'messenger',
          texto: 'hola',
          media: { id: 'm', tipo: 'audio' },
        }),
      ),
    ).resolves.toBe('🎤 x');
  });
});

describe('MediaEntranteService.atenderArchivo', () => {
  it('un evento sin archivo o sin id no es de este servicio', async () => {
    const { servicio } = crearServicio();

    await expect(
      servicio.atenderArchivo(evento(), conversacion('bot')),
    ).resolves.toBe(false);
    await expect(
      servicio.atenderArchivo(
        evento({ mensajeId: null, media: { id: 'f', tipo: 'imagen' } }),
        conversacion('bot'),
      ),
    ).resolves.toBe(false);
  });

  it('atiende comprobantes de messenger e instagram', async () => {
    const { servicio, procesados } = crearServicio({ comprobante: true });
    await expect(
      servicio.atenderArchivo(
        evento({ canal: 'messenger', media: { id: 'f', tipo: 'imagen' } }),
        conversacion('bot'),
      ),
    ).resolves.toBe(true);
    expect(procesados.length).toBe(1);
  });

  it('una foto que es el comprobante esperado se guarda y no se responde', async () => {
    const { servicio, enviados, procesados } = crearServicio({
      comprobante: true,
    });

    const atendido = await servicio.atenderArchivo(
      evento({ media: { id: 'f-1', tipo: 'imagen' } }),
      conversacion('bot'),
    );

    expect(atendido).toBe(true);
    expect(procesados).toEqual([
      {
        canal: 'whatsapp',
        identificadorExterno: '573157861208',
        telefono: '573157861208',
        conversacionId: 'cv-1',
        mensajeId: 'wamid.1',
        mediaId: 'f-1',
      },
    ]);
    expect(enviados).toEqual([]);
  });

  it('procesa comprobante en Instagram o Messenger', async () => {
    const { servicio, procesados } = crearServicio({ comprobante: true });

    const atendido = await servicio.atenderArchivo(
      evento({
        canal: 'instagram',
        identificadorExterno: 'igsid-1',
        telefono: null,
        media: { id: 'https://cdn.instagram.com/receipt.jpg', tipo: 'imagen' },
      }),
      { ...conversacion('bot'), telefono: '3001234567' },
    );

    expect(atendido).toBe(true);
    expect(procesados).toEqual([
      {
        canal: 'instagram',
        identificadorExterno: 'igsid-1',
        telefono: '3001234567',
        conversacionId: 'cv-1',
        mensajeId: 'wamid.1',
        mediaId: 'https://cdn.instagram.com/receipt.jpg',
      },
    ]);
  });

  it('una foto de WhatsApp sin pedido esperándola pasa al equipo', async () => {
    const { servicio, enviados, derivados } = crearServicio({
      comprobante: false,
    });

    const atendido = await servicio.atenderArchivo(
      evento({ media: { id: 'f-1', tipo: 'imagen' } }),
      conversacion('bot'),
    );

    expect(atendido).toBe(true);
    expect(derivados).toEqual([MENSAJE_ARCHIVO_RECIBIDO]);
    expect(enviados).toEqual([]);
  });

  it('si falla guardar el comprobante, también pasa al equipo', async () => {
    const { servicio, derivados } = crearServicio({
      comprobante: new Error('storage'),
    });

    await servicio.atenderArchivo(
      evento({ media: { id: 'f-1', tipo: 'imagen' } }),
      conversacion('bot'),
    );

    expect(derivados).toEqual([MENSAJE_ARCHIVO_RECIBIDO]);
  });

  it('un audio de WhatsApp que no se pudo transcribir pasa al equipo', async () => {
    const { servicio, derivados, procesados } = crearServicio();

    await servicio.atenderArchivo(
      evento({ media: { id: 'a-1', tipo: 'audio' } }),
      conversacion('bot'),
    );

    expect(procesados).toEqual([]);
    expect(derivados).toEqual([MENSAJE_AUDIO_AL_EQUIPO]);
  });

  it('en Messenger solo se le pide que escriba', async () => {
    const { servicio, enviados } = crearServicio();

    await servicio.atenderArchivo(
      evento({ canal: 'messenger', media: { id: 'a-1', tipo: 'audio' } }),
      conversacion('bot'),
    );

    expect(enviados).toEqual([MENSAJE_AUDIO_NO_ENTENDIDO]);
  });

  it('en Messenger, una foto sin pedido abierto ni reciente recibe "solo leo texto"', async () => {
    const { servicio, enviados, derivados } = crearServicio();

    await servicio.atenderArchivo(
      evento({ canal: 'messenger', media: { id: 'f-1', tipo: 'imagen' } }),
      conversacion('bot'),
    );

    expect(enviados).toEqual([MENSAJE_SOLO_TEXTO]);
    expect(derivados).toEqual([]);
  });

  it('en Messenger, una foto con un pedido abierto o de esta noche pasa al equipo', async () => {
    const { servicio, enviados, derivados } = crearServicio({
      pedidoAbierto: true,
    });

    await servicio.atenderArchivo(
      evento({ canal: 'messenger', media: { id: 'f-1', tipo: 'imagen' } }),
      conversacion('bot'),
    );

    expect(derivados).toEqual([MENSAJE_ARCHIVO_RECIBIDO]);
    expect(enviados).toEqual([]);
  });

  it('en Instagram, un audio con pedido abierto sigue pidiendo que escriba', async () => {
    const { servicio, enviados } = crearServicio({ pedidoAbierto: true });

    await servicio.atenderArchivo(
      evento({ canal: 'instagram', media: { id: 'a-1', tipo: 'audio' } }),
      conversacion('bot'),
    );

    expect(enviados).toEqual([MENSAJE_AUDIO_NO_ENTENDIDO]);
  });

  it('con la conversación derivada no se responde, pero el comprobante igual se intenta guardar', async () => {
    const { servicio, enviados, procesados } = crearServicio({
      comprobante: false,
    });

    const atendido = await servicio.atenderArchivo(
      evento({ media: { id: 'f-1', tipo: 'imagen' } }),
      conversacion('derivado'),
    );

    expect(atendido).toBe(true);
    expect(procesados).toHaveLength(1);
    expect(enviados).toEqual([]);
  });
});

describe('MediaEntranteService: videos', () => {
  it('un video no se toma como comprobante y el bot le pide que escriba', async () => {
    const { servicio, enviados, procesados } = crearServicio({
      comprobante: true,
    });

    const atendido = await servicio.atenderArchivo(
      evento({
        canal: 'instagram',
        media: { id: 'https://x/v.mp4', tipo: 'video' },
      }),
      conversacion('bot'),
    );

    expect(atendido).toBe(true);
    expect(procesados).toEqual([]);
    expect(enviados).toEqual([MENSAJE_SOLO_TEXTO]);
  });
});
