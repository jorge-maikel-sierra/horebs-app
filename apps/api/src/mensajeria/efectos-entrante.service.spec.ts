import type { ComunicacionesLogService } from '../comunicaciones/comunicaciones-log.service';
import type { PushService } from '../push/push.service';
import type { ArchivosChatService } from './archivos-chat.service';
import type {
  ConversacionCompleta,
  MensajeConversacion,
} from './conversaciones.tipos';
import { EfectosEntranteService } from './efectos-entrante.service';
import type { EventoEntrante } from './parseo-webhook';
import type { PreferenciasContactoService } from './preferencias-contacto.service';

const CONVERSACION = { id: 'cv-1', estado: 'derivado' } as ConversacionCompleta;
const MENSAJE = { texto: 'No recibir más mensajes' } as MensajeConversacion;

function evento(extra: Partial<EventoEntrante> = {}): EventoEntrante {
  return {
    canal: 'whatsapp',
    identificadorExterno: '573001112233',
    telefono: '573001112233',
    texto: 'No recibir más mensajes',
    procedenciaAnuncio: null,
    mensajeId: 'wamid.1',
    entrada: { tipo: 'boton', id: 'ck:promo:baja' },
    ...extra,
  };
}

function crearServicio(falla = false): {
  servicio: EfectosEntranteService;
  bajas: string[];
  archivados: string[];
} {
  const bajas: string[] = [];
  const archivados: string[] = [];
  const preferencias = {
    darDeBaja: (telefono: string, conversacionId: string) => {
      bajas.push(`${telefono}:${conversacionId}`);
      return falla ? Promise.reject(new Error('base')) : Promise.resolve();
    },
  };
  const servicio = new EfectosEntranteService(
    {
      guardarEnSegundoPlano: (_m: unknown, media: { tipo: string }) =>
        archivados.push(media.tipo),
    } as unknown as ArchivosChatService,
    { avisarMensaje: () => undefined } as unknown as PushService,
    preferencias as unknown as PreferenciasContactoService,
    {
      registrarEstadosEnSegundoPlano: () => undefined,
    } as unknown as ComunicacionesLogService,
  );
  return { servicio, bajas, archivados };
}

describe('EfectosEntranteService.aplicar', () => {
  it('el botón "No recibir más mensajes" da de baja aunque la conversación esté derivada', () => {
    const { servicio, bajas } = crearServicio();

    servicio.aplicar(CONVERSACION, MENSAJE, evento());

    expect(bajas).toEqual(['573001112233:cv-1']);
  });

  it('otro botón o un texto no dan de baja', () => {
    const { servicio, bajas } = crearServicio();

    servicio.aplicar(
      CONVERSACION,
      MENSAJE,
      evento({ entrada: { tipo: 'boton', id: 'ck:lomismo:si' } }),
    );
    servicio.aplicar(CONVERSACION, MENSAJE, evento({ entrada: undefined }));

    expect(bajas).toEqual([]);
  });

  it('el mismo id por Messenger no da de baja (las plantillas son de WhatsApp)', () => {
    const { servicio, bajas } = crearServicio();

    servicio.aplicar(CONVERSACION, MENSAJE, evento({ canal: 'messenger' }));

    expect(bajas).toEqual([]);
  });

  it('si la base falla no revienta el webhook', async () => {
    const { servicio, bajas } = crearServicio(true);

    expect(() =>
      servicio.aplicar(CONVERSACION, MENSAJE, evento()),
    ).not.toThrow();
    await new Promise((r) => setImmediate(r));
    expect(bajas).toHaveLength(1);
  });

  it('guarda el adjunto original', () => {
    const { servicio, archivados } = crearServicio();

    servicio.aplicar(
      CONVERSACION,
      MENSAJE,
      evento({ entrada: undefined, media: { id: 'm-1', tipo: 'audio' } }),
    );

    expect(archivados).toEqual(['audio']);
  });
});
