import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { MailService } from '../mail/mail.service';
import { PushService } from '../push/push.service';
import { SupabaseService } from '../supabase/supabase.service';
import { errorDeBase } from '../common/error-de-base';
import { INSUMO_BOMBONA_GAS, armarRecordatorioGas } from './recordatorio-gas';

/** Cada lunes 8:00 a. m. (Bogotá): la bombona de gas dura una semana. */
@Injectable()
export class RecordatorioGasService {
  private readonly logger = new Logger(RecordatorioGasService.name);

  constructor(
    private readonly supabase: SupabaseService,
    private readonly push: PushService,
    private readonly mail: MailService,
  ) {}

  @Cron('0 8 * * 1', {
    name: 'recordatorio-gas',
    timeZone: 'America/Bogota',
  })
  async recordarCadaSemana(): Promise<void> {
    try {
      const aviso = armarRecordatorioGas(await this.existencias());
      this.push.avisar(aviso.push);
      this.mail.enviarAvisoEquipo({
        asunto: aviso.asunto,
        texto: aviso.texto,
        html: aviso.html,
      });
    } catch (err) {
      this.logger.error(
        `No se pudo enviar el recordatorio del gas: ${(err as Error).message}`,
      );
    }
  }

  private async existencias(): Promise<number> {
    const { data, error } = await this.supabase
      .getClient()
      .from('insumos')
      .select('stock_actual_g')
      .eq('nombre', INSUMO_BOMBONA_GAS)
      .maybeSingle<{ stock_actual_g: number }>();
    if (error) throw errorDeBase(error);
    return Math.max(0, Math.round(Number(data?.stock_actual_g ?? 0)));
  }
}
