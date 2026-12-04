import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { errorDeBase } from '../common/error-de-base';
import { SupabaseService } from '../supabase/supabase.service';
import { ConversacionesService } from './conversaciones.service';
import { tocaVolverAlBot, type MensajeRetorno } from './retorno-al-bot';

// Alcanza para ver la última respuesta del equipo en un chat movido.
const MENSAJES_REVISADOS = 30;

/** Devuelve al bot los chats que atendió una persona y quedaron quietos (ver retorno-al-bot.ts). */
@Injectable()
export class RetornoAlBotService {
  private readonly logger = new Logger(RetornoAlBotService.name);
  private ejecutando = false;

  constructor(
    private readonly supabase: SupabaseService,
    private readonly conversaciones: ConversacionesService,
  ) {}

  @Cron('*/5 * * * *', { name: 'retorno-al-bot' })
  async ejecutar(ahora: Date = new Date()): Promise<void> {
    if (this.ejecutando) return;
    this.ejecutando = true;
    try {
      for (const id of await this.derivadas()) {
        await this.revisar(id, ahora).catch((err: unknown) =>
          this.logger.error(
            `No se pudo devolver al bot la conversación ${id}: ${err instanceof Error ? err.message : String(err)}`,
          ),
        );
      }
    } finally {
      this.ejecutando = false;
    }
  }

  private async revisar(id: string, ahora: Date): Promise<void> {
    if (!tocaVolverAlBot(await this.ultimosMensajes(id), ahora)) return;
    await this.conversaciones.actualizarEstadoManual(id, 'bot');
    this.logger.log(
      `Conversación ${id} vuelve al bot: el equipo la atendió y lleva un rato sin mensajes.`,
    );
  }

  private async derivadas(): Promise<string[]> {
    const { data, error } = await this.supabase
      .getClient()
      .from('conversaciones_bot')
      .select('id')
      .eq('estado', 'derivado')
      .returns<{ id: string }[]>();
    if (error) throw errorDeBase(error);
    return (data ?? []).map((c) => c.id);
  }

  private async ultimosMensajes(id: string): Promise<MensajeRetorno[]> {
    const { data, error } = await this.supabase
      .getClient()
      .from('mensajes_conversacion')
      .select('direccion, created_at')
      .eq('conversacion_id', id)
      .order('created_at', { ascending: false })
      .limit(MENSAJES_REVISADOS)
      .returns<MensajeRetorno[]>();
    if (error) throw errorDeBase(error);
    return data ?? [];
  }
}
