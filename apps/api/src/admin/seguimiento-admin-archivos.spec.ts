import { BadRequestException, ConflictException } from '@nestjs/common';
import type { ArchivosChatService } from '../mensajeria/archivos-chat.service';
import type { ConversacionesService } from '../mensajeria/conversaciones.service';
import type { ConversacionCompleta } from '../mensajeria/conversaciones.tipos';
import type { EnvioHerramientasService } from '../mensajeria/envio-herramientas.service';
import type { MetaGraphService } from '../mensajeria/meta-graph.service';
import { SeguimientoAdminService } from './seguimiento-admin.service';

const PDF = Buffer.from('%PDF-1.4 hola').toString('base64');
const ENTRADA = {
  nombre: 'menu.pdf',
  mime: 'application/pdf',
  datos_base64: PDF,
};

function conversacion(canal: string, hace = 0): ConversacionCompleta {
  return {
    id: 'cv-1',
    canal,
    estado: 'derivado',
    identificador_externo: '573157861208',
    ultima_interaccion: new Date(Date.now() - hace).toISOString(),
  } as ConversacionCompleta;
}

function crear(c: ConversacionCompleta, falla = false) {
  const log: string[] = [];
  const cuerpos: Record<string, unknown>[] = [];
  const conversaciones = {
    obtenerPorId: () => Promise.resolve(c),
    actualizarEstadoManual: () => Promise.resolve(),
    registrarMensaje: (_i: string, _d: string, texto: string) => {
      log.push(`registro:${texto}`);
      return Promise.resolve({ id: 'm-1', texto });
    },
  };
  const metaGraph = {
    enviarCuerpo: (_c: string, cuerpo: Record<string, unknown>) => {
      if (falla) return Promise.reject(new Error('Meta no respondió'));
      cuerpos.push(cuerpo);
      return Promise.resolve();
    },
    enviarMensajeSesion: (_c: string, _d: string, texto: string) => {
      log.push(`texto:${texto}`);
      return Promise.resolve();
    },
  };
  const archivos = {
    subirSaliente: () =>
      Promise.resolve({ path: 'cv-1/s.pdf', url: 'https://firmada' }),
    vincularSaliente: (id: string, tipo: string) => {
      log.push(`vinculo:${id}:${tipo}`);
      return Promise.resolve();
    },
    descartarSaliente: (path: string) => {
      log.push(`descarta:${path}`);
      return Promise.resolve();
    },
  };
  const servicio = new SeguimientoAdminService(
    conversaciones as unknown as ConversacionesService,
    metaGraph as unknown as MetaGraphService,
    archivos as unknown as ArchivosChatService,
    {} as unknown as EnvioHerramientasService,
  );
  return { servicio, log, cuerpos };
}

describe('SeguimientoAdminService.enviarArchivo', () => {
  it('WhatsApp: manda el documento con su pie y lo liga al mensaje', async () => {
    const { servicio, log, cuerpos } = crear(conversacion('whatsapp'));
    const m = await servicio.enviarArchivo(
      'cv-1',
      { ...ENTRADA, leyenda: 'Nuestro menú' },
      'u-1',
    );
    expect(cuerpos[0]).toMatchObject({
      type: 'document',
      document: { link: 'https://firmada', caption: 'Nuestro menú' },
    });
    expect(log).toEqual([
      'registro:📎 Documento: Nuestro menú',
      'vinculo:m-1:documento',
    ]);
    expect(m).toMatchObject({
      media_tipo: 'documento',
      media_path: 'cv-1/s.pdf',
    });
  });

  it('Messenger: el pie va como texto aparte', async () => {
    const { servicio, log } = crear(conversacion('messenger'));
    await servicio.enviarArchivo(
      'cv-1',
      { ...ENTRADA, leyenda: 'Hola' },
      'u-1',
    );
    expect(log[0]).toBe('texto:Hola');
  });

  it('Instagram no admite PDF y no sube nada', async () => {
    const { servicio, cuerpos } = crear(conversacion('instagram'));
    await expect(
      servicio.enviarArchivo('cv-1', ENTRADA, 'u-1'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(cuerpos).toEqual([]);
  });

  it('pasadas 24 h no deja enviar (409)', async () => {
    const { servicio } = crear(conversacion('whatsapp', 25 * 3_600_000));
    await expect(
      servicio.enviarArchivo('cv-1', ENTRADA, 'u-1'),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('si Meta falla borra el archivo subido y no registra mensaje', async () => {
    const { servicio, log } = crear(conversacion('whatsapp'), true);
    await expect(
      servicio.enviarArchivo('cv-1', ENTRADA, 'u-1'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(log).toEqual(['descarta:cv-1/s.pdf']);
  });
});
