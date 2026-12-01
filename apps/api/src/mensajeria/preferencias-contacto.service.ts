import { Injectable, Logger } from '@nestjs/common';
import { errorDeBase } from '../common/error-de-base';
import { SupabaseService } from '../supabase/supabase.service';
import { ConversacionesService } from './conversaciones.service';
import { MetaGraphService } from './meta-graph.service';

export const TEXTO_BAJA_PROMOCIONES =
  'Listo, no te volveremos a enviar promociones 🙌 Si algún día se te antoja una pizza, escríbenos por aquí.';

const DIGITOS_VISIBLES = 4;

/** Quién pidió no recibir más plantillas de WhatsApp. */
@Injectable()
export class PreferenciasContactoService {
  private readonly logger = new Logger(PreferenciasContactoService.name);

  constructor(
    private readonly supabase: SupabaseService,
    private readonly metaGraph: MetaGraphService,
    private readonly conversaciones: ConversacionesService,
  ) {}

  /** Lo marca, se lo confirma y deja el mensaje en el hilo. */
  async darDeBaja(telefono: string, conversacionId: string): Promise<void> {
    const { error } = await this.supabase
      .getClient()
      .from('contactos_sin_promociones')
      .upsert(
        { telefono, motivo: 'boton_plantilla' },
        { onConflict: 'telefono' },
      );
    if (error) throw errorDeBase(error);
    await this.metaGraph.enviarMensajeSesion(
      'whatsapp',
      telefono,
      TEXTO_BAJA_PROMOCIONES,
    );
    await this.conversaciones.registrarMensaje(
      conversacionId,
      'saliente_bot',
      TEXTO_BAJA_PROMOCIONES,
    );
    this.logger.log(
      `Contacto dado de baja de las plantillas: …${telefono.slice(-DIGITOS_VISIBLES)}`,
    );
  }
}
