import { randomUUID } from 'node:crypto';
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { errorDeBase } from '../common/error-de-base';
import { SupabaseService } from '../supabase/supabase.service';
import {
  BUCKET_CHAT,
  SEGUNDOS_URL_MEDIA,
  limiteRetencionMedia,
  maxBytesMedia,
  mimeSeguro,
  rutaMedia,
} from './archivos-chat';
import type { MensajeConversacion } from './conversaciones.tipos';
import { MetaGraphService } from './meta-graph.service';
import type { TipoMedia } from './parseo-webhook';

const LOTE_LIMPIEZA = 500;

export interface MediaRecibida {
  id: string;
  tipo: TipoMedia;
}

export interface MedioMensajeDto {
  url: string;
  mime: string;
  tipo: TipoMedia;
}

interface FilaMedia {
  media_tipo: TipoMedia | null;
  media_path: string | null;
  media_mime: string | null;
}

/** Fotos, audios y documentos del chat: se guardan para verlos en el panel. */
@Injectable()
export class ArchivosChatService {
  private readonly logger = new Logger(ArchivosChatService.name);

  constructor(
    private readonly supabase: SupabaseService,
    private readonly metaGraph: MetaGraphService,
  ) {}

  /** Fire-and-forget: bajar el archivo no puede demorar la respuesta del bot. */
  guardarEnSegundoPlano(
    mensaje: MensajeConversacion,
    media: MediaRecibida,
  ): void {
    void this.guardar(mensaje, media).catch((err: Error) =>
      this.logger.error(
        `No se pudo guardar el archivo del mensaje ${mensaje.id}: ${err.message}`,
      ),
    );
  }

  async guardar(
    mensaje: MensajeConversacion,
    media: MediaRecibida,
  ): Promise<void> {
    const archivo = await this.metaGraph.descargarMedia(
      media.id,
      maxBytesMedia(media.tipo),
    );
    const mime = mimeSeguro(archivo.mime);
    const path = rutaMedia(mensaje.conversacion_id, mensaje.id, mime);
    const client = this.supabase.getClient();
    const { error: subida } = await client.storage
      .from(BUCKET_CHAT)
      .upload(path, archivo.datos, { contentType: mime, upsert: true });
    if (subida) throw errorDeBase(subida);
    const { error } = await client
      .from('mensajes_conversacion')
      .update({ media_tipo: media.tipo, media_path: path, media_mime: mime })
      .eq('id', mensaje.id);
    if (error) throw errorDeBase(error);
  }

  /**
   * Sube lo que manda el equipo y devuelve una URL firmada para que Meta lo
   * baje. El mensaje aún no existe: la ruta lleva un id propio y después se
   * liga con `vincularSaliente`.
   */
  async subirSaliente(
    conversacionId: string,
    datos: Buffer,
    mime: string,
  ): Promise<{ path: string; url: string }> {
    const path = rutaMedia(conversacionId, `saliente-${randomUUID()}`, mime);
    const almacen = this.supabase.getClient().storage.from(BUCKET_CHAT);
    const { error } = await almacen.upload(path, datos, { contentType: mime });
    if (error) throw errorDeBase(error);
    const firmada = await almacen.createSignedUrl(path, SEGUNDOS_URL_MEDIA);
    if (firmada.error || !firmada.data) {
      throw errorDeBase(
        firmada.error ?? 'Supabase no devolvió la URL firmada.',
      );
    }
    return { path, url: firmada.data.signedUrl };
  }

  /** Marca el mensaje del historial como foto o documento para que el panel lo muestre. */
  async vincularSaliente(
    mensajeId: string,
    tipo: TipoMedia,
    path: string,
    mime: string,
  ): Promise<void> {
    const { error } = await this.supabase
      .getClient()
      .from('mensajes_conversacion')
      .update({ media_tipo: tipo, media_path: path, media_mime: mime })
      .eq('id', mensajeId);
    if (error) throw errorDeBase(error);
  }

  /** Quita un archivo subido cuyo envío falló. */
  async descartarSaliente(path: string): Promise<void> {
    await this.supabase.getClient().storage.from(BUCKET_CHAT).remove([path]);
  }

  /** URL firmada de una hora para ver el archivo de un mensaje. */
  async medioDeMensaje(mensajeId: string): Promise<MedioMensajeDto> {
    const client = this.supabase.getClient();
    const { data, error } = await client
      .from('mensajes_conversacion')
      .select('media_tipo, media_path, media_mime')
      .eq('id', mensajeId)
      .maybeSingle<FilaMedia>();
    if (error) throw errorDeBase(error);
    if (!data?.media_path || !data.media_tipo) {
      throw new NotFoundException('El archivo ya no está disponible.');
    }
    const firmada = await client.storage
      .from(BUCKET_CHAT)
      .createSignedUrl(data.media_path, SEGUNDOS_URL_MEDIA);
    if (firmada.error || !firmada.data) {
      throw errorDeBase(
        firmada.error ?? 'Supabase no devolvió la URL firmada.',
      );
    }
    return {
      url: firmada.data.signedUrl,
      mime: data.media_mime ?? 'application/octet-stream',
      tipo: data.media_tipo,
    };
  }

  /** Borra de Storage lo vencido y devuelve cuántos archivos fueron. */
  async borrarVencidos(ahora: Date): Promise<number> {
    const client = this.supabase.getClient();
    const { data, error } = await client
      .from('mensajes_conversacion')
      .select('id, media_path')
      .not('media_path', 'is', null)
      .lt('created_at', limiteRetencionMedia(ahora))
      .limit(LOTE_LIMPIEZA)
      .returns<{ id: string; media_path: string }[]>();
    if (error) throw errorDeBase(error);
    if (!data?.length) return 0;
    const { error: borrado } = await client.storage
      .from(BUCKET_CHAT)
      .remove(data.map((f) => f.media_path));
    if (borrado) throw errorDeBase(borrado);
    const { error: marca } = await client
      .from('mensajes_conversacion')
      .update({ media_path: null })
      .in(
        'id',
        data.map((f) => f.id),
      );
    if (marca) throw errorDeBase(marca);
    return data.length;
  }
}
