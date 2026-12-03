import { Injectable, Logger } from '@nestjs/common';
import {
  ComprobantesService,
  type ProcesarComprobanteInput,
} from './comprobantes.service';
import type { ConversacionCompleta } from './conversaciones.tipos';
import { GeminiService } from './gemini.service';
import { MetaGraphService } from './meta-graph.service';
import type { ContextoCheckout } from './checkout-whatsapp';
import type { EventoEntrante } from './parseo-webhook';
import { PedidoAbiertoService } from './pedido-abierto.service';
import {
  MENSAJE_ARCHIVO_RECIBIDO,
  MENSAJE_AUDIO_AL_EQUIPO,
} from './textos-whatsapp';

// Respuesta fija cuando llega algo que el bot no sabe leer.
export const MENSAJE_SOLO_TEXTO =
  'Por ahora solo puedo leer mensajes de texto 🙏 ¿Me lo escribes?';
export const MENSAJE_AUDIO_NO_ENTENDIDO =
  'No pude escuchar bien tu audio 🙏 ¿Me lo escribes?';

/** Una foto o un PDF: lo único que puede ser un comprobante. */
function esArchivo(tipo: string | undefined): boolean {
  return tipo === 'imagen' || tipo === 'documento';
}

/** Lo que llega como archivo: notas de voz, fotos y documentos de WhatsApp. */
@Injectable()
export class MediaEntranteService {
  private readonly logger = new Logger(MediaEntranteService.name);

  constructor(
    private readonly gemini: GeminiService,
    private readonly metaGraph: MetaGraphService,
    private readonly equipo: PedidoAbiertoService,
    private readonly comprobantes: ComprobantesService,
  ) {}

  /**
   * Nota de voz: se transcribe y sigue como si el cliente lo hubiera
   * escrito. Devuelve el texto para el historial, que queda con 🎤 para que
   * el equipo sepa que fue un audio.
   */
  async transcribirNota(evento: EventoEntrante): Promise<string> {
    if (evento.media?.tipo !== 'audio') {
      return evento.texto;
    }
    const transcripcion = await this.transcribir(evento.media.id);
    if (!transcripcion) return evento.texto;
    evento.texto = transcripcion;
    evento.media = undefined;
    return `🎤 ${transcripcion}`;
  }

  /**
   * Foto o PDF: si el cliente tiene un pedido esperando el comprobante de
   * transferencia, se guarda ahí — aunque la conversación esté derivada.
   * Devuelve true si el evento ya quedó atendido (no sigue al bot).
   */
  async atenderArchivo(
    evento: EventoEntrante,
    conversacion: ConversacionCompleta,
  ): Promise<boolean> {
    const { media, mensajeId } = evento;
    if (!media || !mensajeId) return false;
    // Un sticker queda en el historial; contestarle "solo leo texto" sobra.
    if (media.tipo === 'sticker') return true;

    if (
      esArchivo(media.tipo) &&
      (await this.guardarComprobante({
        canal: evento.canal,
        identificadorExterno: evento.identificadorExterno,
        telefono: evento.telefono ?? conversacion.telefono ?? null,
        conversacionId: conversacion.id,
        mensajeId,
        mediaId: media.id,
      }))
    ) {
      return true;
    }
    if (conversacion.estado === 'derivado') return true;

    await this.contestar(evento, conversacion, mensajeId);
    return true;
  }

  /** Lo que no era un comprobante de un pedido registrado. */
  private async contestar(
    evento: EventoEntrante,
    conversacion: ConversacionCompleta,
    mensajeId: string,
  ): Promise<void> {
    const tipo = evento.media?.tipo;
    const ctx: ContextoCheckout = {
      canal: evento.canal,
      identificadorExterno: evento.identificadorExterno,
      telefono: evento.telefono ?? conversacion.telefono ?? null,
      conversacionId: conversacion.id,
      mensajeId,
    };
    if (await this.vaAlEquipo(evento.canal, tipo, ctx)) {
      await this.equipo.derivar(
        ctx,
        tipo === 'audio' ? MENSAJE_AUDIO_AL_EQUIPO : MENSAJE_ARCHIVO_RECIBIDO,
      );
      return;
    }
    await this.equipo.avisar(
      ctx,
      tipo === 'audio' ? MENSAJE_AUDIO_NO_ENTENDIDO : MENSAJE_SOLO_TEXTO,
    );
  }

  /**
   * En WhatsApp casi siempre es el comprobante de un pedido que tomó una
   * persona, y un audio que no se entendió lo escucha alguien desde el panel.
   * En Messenger e Instagram, una foto con un pedido abierto o de esta noche
   * suele ser el comprobante o la ubicación: también la ve una persona.
   */
  private async vaAlEquipo(
    canal: EventoEntrante['canal'],
    tipo: string | undefined,
    ctx: ContextoCheckout,
  ): Promise<boolean> {
    if (canal === 'whatsapp') return esArchivo(tipo) || tipo === 'audio';
    return esArchivo(tipo) && this.equipo.hayPedidoAbiertoOReciente(ctx);
  }

  private async guardarComprobante(
    datos: ProcesarComprobanteInput,
  ): Promise<boolean> {
    try {
      return await this.comprobantes.procesar(datos);
    } catch (err) {
      this.logger.error(
        `No se pudo procesar el archivo de ${datos.identificadorExterno}: ${(err as Error).message}`,
      );
      return false;
    }
  }

  private async transcribir(mediaId: string): Promise<string | null> {
    try {
      const audio = await this.metaGraph.descargarMedia(mediaId);
      return await this.gemini.transcribirAudio(audio.datos, audio.mime);
    } catch (err) {
      this.logger.warn(
        `No se pudo descargar el audio ${mediaId}: ${(err as Error).message}`,
      );
      return null;
    }
  }
}
