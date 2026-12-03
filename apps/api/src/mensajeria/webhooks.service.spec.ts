import type { EfectosEntranteService } from './efectos-entrante.service';
import type { ConfigService } from '@nestjs/config';
import { createHmac } from 'crypto';
import type { CatalogService } from '../catalog/catalog.service';
import type { ConversacionesService } from './conversaciones.service';
import type { ConversacionCompleta } from './conversaciones.tipos';
import type { MediaEntranteService } from './media-entrante.service';
import type { EventoEntrante } from './parseo-webhook';
import type { OrigenConversacionService } from './origen-conversacion.service';
import { RegistroEntranteService } from './registro-entrante.service';
import type { RespuestaBotService } from './respuesta-bot.service';
import { WebhooksService } from './webhooks.service';

const CONVERSACION = { id: 'cv-1', estado: 'bot' } as ConversacionCompleta;

function evento(extra: Partial<EventoEntrante> = {}): EventoEntrante {
  return {
    canal: 'whatsapp',
    identificadorExterno: '573157861208',
    telefono: '573157861208',
    texto: 'hola',
    procedenciaAnuncio: null,
    mensajeId: 'wamid.1',
    ...extra,
  };
}

interface Opciones {
  duplicado?: boolean;
  falloDuplicado?: boolean;
  estado?: 'bot' | 'derivado';
  archivoAtendido?: boolean;
}

function crearServicio(opciones: Opciones = {}) {
  const llamadas: string[] = [];
  const registrados: string[] = [];
  const ctwa: string[] = [];
  const conversaciones = {
    yaProcesado: () => {
      llamadas.push('yaProcesado');
      if (opciones.falloDuplicado) return Promise.reject(new Error('tabla'));
      return Promise.resolve(opciones.duplicado ?? false);
    },
    registrarInteraccion: () => {
      llamadas.push('registrarInteraccion');
      return Promise.resolve({
        ...CONVERSACION,
        estado: opciones.estado ?? 'bot',
      });
    },
    obtenerVentana: () =>
      Promise.resolve({
        conversacionId: 'cv-1',
        estado: opciones.estado ?? 'bot',
        ultimaInteraccion: new Date(),
      }),
    actualizarEstadoManual: (_id: string, estado: string) => {
      llamadas.push(`estado:${estado}`);
      return Promise.resolve();
    },
    registrarMensaje: (_id: string, _dir: string, texto: string) => {
      llamadas.push('registrarMensaje');
      registrados.push(texto);
      return Promise.resolve();
    },
  };
  const catalog = {
    resolverCarrito: () =>
      Promise.resolve({ disponibles: [], noDisponibles: 2 }),
  };
  const medios = {
    transcribirNota: (e: EventoEntrante) => {
      llamadas.push('transcribirNota');
      // Como el servicio real: el audio transcrito sale del evento.
      if (e.media?.tipo === 'audio') e.media = undefined;
      return Promise.resolve(e.texto);
    },
    atenderArchivo: () => {
      llamadas.push('atenderArchivo');
      return Promise.resolve(opciones.archivoAtendido ?? false);
    },
  };
  const respuestas: unknown[] = [];
  const respuesta = {
    responder: (_e: EventoEntrante, _c: unknown, carrito: unknown) => {
      llamadas.push('responder');
      respuestas.push(carrito);
      return Promise.resolve();
    },
  };
  const origenes: { canal: string; id: string; origen: unknown }[] = [];
  const origen = {
    guardarCtwaClid: (_c: string, _id: string, clid: string) => {
      ctwa.push(clid);
      return Promise.resolve();
    },
    registrar: (canal: string, id: string, o: unknown) => {
      origenes.push({ canal, id, origen: o });
      return Promise.resolve();
    },
  };
  const archivados: string[] = [];
  const servicio = new WebhooksService(
    new RegistroEntranteService(
      conversaciones as unknown as ConversacionesService,
      origen as unknown as OrigenConversacionService,
      { get: () => 'app-bot' } as unknown as ConfigService,
      {
        aplicar: (_c: unknown, _m: unknown, e: EventoEntrante) => {
          llamadas.push('efectos');
          if (e.media) archivados.push(e.media.tipo);
        },
      } as unknown as EfectosEntranteService,
    ),
    catalog as unknown as CatalogService,
    medios as unknown as MediaEntranteService,
    respuesta as unknown as RespuestaBotService,
  );
  return {
    servicio,
    llamadas,
    registrados,
    ctwa,
    respuestas,
    origenes,
    archivados,
  };
}

describe('WebhooksService.verificarFirma', () => {
  const { servicio } = crearServicio();
  const cuerpo = Buffer.from('{"a":1}');
  const firma = (secreto: string): string =>
    `sha256=${createHmac('sha256', secreto).update(cuerpo).digest('hex')}`;

  it('acepta la firma HMAC correcta', () => {
    expect(servicio.verificarFirma('secreto', cuerpo, firma('secreto'))).toBe(
      true,
    );
  });

  it('rechaza una firma de otro secreto, sin prefijo o ausente', () => {
    expect(servicio.verificarFirma('secreto', cuerpo, firma('otro'))).toBe(
      false,
    );
    expect(servicio.verificarFirma('secreto', cuerpo, 'abc')).toBe(false);
    expect(servicio.verificarFirma('secreto', cuerpo, undefined)).toBe(false);
  });

  it('rechaza una firma de distinto largo', () => {
    expect(servicio.verificarFirma('secreto', cuerpo, 'sha256=abcd')).toBe(
      false,
    );
  });

  it('acepta firmas de payloads con caracteres no ASCII (tildes, ñ, emojis)', () => {
    const cuerpoNoAscii = Buffer.from(
      JSON.stringify({ texto: 'Pizza con jalapeño 🍕, champiñones y piña' }),
      'utf8',
    );
    const firmaNoAscii = `sha256=${createHmac('sha256', 'secreto')
      .update(cuerpoNoAscii)
      .digest('hex')}`;
    expect(
      servicio.verificarFirma('secreto', cuerpoNoAscii, firmaNoAscii),
    ).toBe(true);
  });
});

describe('WebhooksService.procesarMessenger', () => {
  const mensaje = (mid: string, texto: string, psid = 'psid-1') => ({
    sender: { id: psid },
    recipient: { id: 'pagina-1' },
    timestamp: 1,
    message: { mid, text: texto },
  });
  const esperar = (ms: number): Promise<void> =>
    new Promise((resolver) => setTimeout(resolver, ms));

  it('atiende de a uno los mensajes seguidos de un mismo cliente y en paralelo a los de otros', async () => {
    const { servicio } = crearServicio();
    const eventos: string[] = [];
    jest
      .spyOn(servicio, 'manejarEvento')
      .mockImplementation(async (e: EventoEntrante) => {
        eventos.push(`inicio:${e.texto}`);
        await esperar(e.texto === 'lento' ? 40 : 5);
        eventos.push(`fin:${e.texto}`);
      });

    servicio.procesarMessenger({
      object: 'page',
      entry: [
        {
          id: 'pagina-1',
          messaging: [
            mensaje('m1', 'lento'),
            mensaje('m2', 'segundo'),
            mensaje('m3', 'otro-cliente', 'psid-2'),
          ],
        },
      ],
    });
    await esperar(120);

    expect(eventos.indexOf('fin:lento')).toBeLessThan(
      eventos.indexOf('inicio:segundo'),
    );
    expect(eventos.indexOf('inicio:otro-cliente')).toBeLessThan(
      eventos.indexOf('fin:lento'),
    );
  });
});

describe('WebhooksService.manejarEvento', () => {
  it('si el cliente manda lo mismo dos veces en segundos, se contesta una sola vez', async () => {
    const { servicio, llamadas, registrados } = crearServicio();

    await servicio.manejarEvento(
      evento({ mensajeId: 'mid.a', texto: '¿Precio?' }),
    );
    await servicio.manejarEvento(
      evento({ mensajeId: 'mid.b', texto: '¿Precio?' }),
    );

    expect(llamadas.filter((l) => l === 'responder')).toHaveLength(1);
    expect(registrados).toEqual(['¿Precio?', '¿Precio?']);
  });

  it('un mensaje nuevo se registra y le responde el bot', async () => {
    const { servicio, llamadas, registrados } = crearServicio();

    await servicio.manejarEvento(evento());

    expect(llamadas).toEqual([
      'yaProcesado',
      'transcribirNota',
      'registrarInteraccion',
      'registrarMensaje',
      'efectos',
      'atenderArchivo',
      'responder',
    ]);
    expect(registrados).toEqual(['hola']);
  });

  it('un reenvío de Meta (mismo mensaje) se ignora sin tocar nada más', async () => {
    const { servicio, llamadas } = crearServicio({ duplicado: true });

    await servicio.manejarEvento(evento());

    expect(llamadas).toEqual(['yaProcesado']);
  });

  it('si no se puede verificar el duplicado, se procesa igual', async () => {
    const { servicio, llamadas } = crearServicio({ falloDuplicado: true });

    await servicio.manejarEvento(evento());

    expect(llamadas).toContain('responder');
  });

  it('un evento sin id de mensaje no consulta duplicados', async () => {
    const { servicio, llamadas } = crearServicio();

    await servicio.manejarEvento(evento({ mensajeId: null }));

    expect(llamadas).not.toContain('yaProcesado');
  });

  it('el carrito del catálogo se cruza con la base y arma el texto', async () => {
    const { servicio, registrados, respuestas } = crearServicio();

    await servicio.manejarEvento(
      evento({
        carrito: { items: [{ varianteId: 'v-1', cantidad: 1 }], nota: null },
      }),
    );

    expect(registrados[0]).toContain(
      'ninguno de esos productos está disponible',
    );
    expect(respuestas[0]).toEqual({ disponibles: [], noDisponibles: 2 });
  });

  it('si el archivo ya quedó atendido, el bot no responde', async () => {
    const { servicio, llamadas } = crearServicio({ archivoAtendido: true });

    await servicio.manejarEvento(evento());

    expect(llamadas).toContain('atenderArchivo');
    expect(llamadas).not.toContain('responder');
  });

  it('una conversación derivada guarda el mensaje pero no se auto-responde', async () => {
    const { servicio, llamadas, registrados } = crearServicio({
      estado: 'derivado',
    });

    await servicio.manejarEvento(evento());

    expect(registrados).toEqual(['hola']);
    expect(llamadas).not.toContain('responder');
  });

  it('"No recibir más mensajes" de una plantilla se guarda y el bot no contesta', async () => {
    const { servicio, llamadas } = crearServicio();

    await servicio.manejarEvento(
      evento({
        texto: 'No recibir más mensajes',
        entrada: { tipo: 'boton', id: 'ck:promo:baja' },
      }),
    );

    expect(llamadas).toContain('efectos');
    expect(llamadas).not.toContain('responder');
  });

  it('guarda el ctwa_clid solo en WhatsApp con clic en anuncio', async () => {
    const wa = crearServicio();
    const messenger = crearServicio();
    const anuncio = { esAnuncio: true, ctwaClid: 'clid-1' };

    await wa.servicio.manejarEvento(evento({ procedenciaAnuncio: anuncio }));
    await messenger.servicio.manejarEvento(
      evento({ canal: 'messenger', procedenciaAnuncio: anuncio }),
    );

    expect(wa.ctwa).toEqual(['clid-1']);
    expect(messenger.ctwa).toEqual([]);
  });

  it('guarda el origen del anuncio de Instagram con su ref', async () => {
    const { servicio, origenes } = crearServicio();

    await servicio.manejarEvento(
      evento({
        canal: 'instagram',
        identificadorExterno: 'igsid-1',
        procedenciaAnuncio: {
          esAnuncio: true,
          anuncioId: 'ad-7',
          fuente: 'ADS',
          ref: 'promo_miercoles',
        },
      }),
    );

    expect(origenes).toEqual([
      {
        canal: 'instagram',
        id: 'igsid-1',
        origen: {
          fuente: 'ADS',
          anuncioId: 'ad-7',
          ref: 'promo_miercoles',
          titulo: null,
        },
      },
    ]);
  });

  it('sin referral no guarda origen', async () => {
    const { servicio, origenes } = crearServicio();

    await servicio.manejarEvento(evento());

    expect(origenes).toEqual([]);
  });

  it('un referral suelto de Messenger guarda el origen y no responde', async () => {
    const { servicio, origenes, llamadas } = crearServicio();

    servicio.procesarMessenger({
      object: 'page',
      entry: [
        {
          id: 'page-1',
          messaging: [
            {
              sender: { id: 'psid-1' },
              referral: {
                source: 'SHORTLINK',
                type: 'OPEN_THREAD',
                ref: 'qr_caja',
              },
            },
          ],
        },
      ],
    });
    await new Promise((r) => setImmediate(r));

    expect(origenes).toEqual([
      {
        canal: 'messenger',
        id: 'psid-1',
        origen: {
          fuente: 'SHORTLINK',
          anuncioId: null,
          ref: 'qr_caja',
          titulo: null,
        },
      },
    ]);
    expect(llamadas).not.toContain('responder');
  });

  describe('respuestas del equipo desde Meta Business Suite (ecos)', () => {
    const eco = (appId: string | undefined, texto = 'Ya te lo enviamos') => ({
      object: 'page',
      entry: [
        {
          messaging: [
            {
              sender: { id: 'page-1' },
              recipient: { id: 'psid-9' },
              message: {
                mid: 'm-eco',
                is_echo: true,
                app_id: appId,
                text: texto,
              },
            },
          ],
        },
      ],
    });
    const esperar = () => new Promise((r) => setImmediate(r));

    it('un eco de otra app pausa al bot y guarda el mensaje del equipo', async () => {
      const { servicio, llamadas, registrados } = crearServicio();

      servicio.procesarMessenger(eco('263902037430900'));
      await esperar();
      await esperar();

      expect(llamadas).toContain('estado:derivado');
      expect(registrados).toEqual(['Ya te lo enviamos']);
      expect(llamadas).not.toContain('responder');
    });

    it('el eco de nuestra propia app (bot o panel) se ignora', async () => {
      const { servicio, llamadas, registrados } = crearServicio();

      servicio.procesarMessenger(eco('app-bot'));
      await esperar();

      expect(llamadas).not.toContain('estado:derivado');
      expect(registrados).toEqual([]);
    });

    it('un eco sin app_id no pausa al bot (no se sabe quién lo mandó)', async () => {
      const { servicio, llamadas } = crearServicio();

      servicio.procesarMessenger(eco(undefined));
      await esperar();

      expect(llamadas).not.toContain('estado:derivado');
    });
  });
});

describe('WebhooksService: archivos', () => {
  it('guarda el audio original aunque la transcripción lo quite del evento', async () => {
    const { servicio, archivados } = crearServicio();

    await servicio.manejarEvento({
      canal: 'whatsapp',
      identificadorExterno: '57300',
      telefono: '57300',
      texto: '🎤 Nota de voz',
      procedenciaAnuncio: null,
      mensajeId: 'wamid.audio',
      media: { id: 'm-audio', tipo: 'audio' },
    });

    expect(archivados).toEqual(['audio']);
  });
});
