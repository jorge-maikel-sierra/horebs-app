import { Injectable, Logger } from '@nestjs/common';
import { errorDeBase } from '../common/error-de-base';
import { SupabaseService } from '../supabase/supabase.service';
import { dentroDeLaVentana, waId } from './avisos-pedido';
import {
  debeAvisarVentaCaja,
  textoVentaCaja,
  type VentaCajaParaAviso,
} from './aviso-venta-caja';
import { ConversacionesService } from './conversaciones.service';
import { MetaGraphService } from './meta-graph.service';

/**
 * Pedido cerrado por una persona en el chat del bot y registrado en la caja
 * (6 dic 2026: el cliente pidió "me avisa cuando salga" y no había cómo). Se
 * liga el pedido a la conversación por el teléfono, así el bot lo ve si el
 * cliente pregunta por él, y se le confirma por el mismo chat.
 */
@Injectable()
export class AvisoVentaCajaService {
  private readonly logger = new Logger(AvisoVentaCajaService.name);

  constructor(
    private readonly supabase: SupabaseService,
    private readonly conversaciones: ConversacionesService,
    private readonly metaGraph: MetaGraphService,
  ) {}

  /** Fire-and-forget: nunca tumba la venta. */
  avisar(venta: VentaCajaParaAviso, telefono: string | null): void {
    if (!telefono || !debeAvisarVentaCaja(venta)) return;
    this.ligarYAvisar(venta, waId(telefono)).catch((err: Error) =>
      this.logger.error(
        `No se pudo avisar la venta de caja ${venta.id} por el chat: ${err.message}`,
      ),
    );
  }

  private async ligarYAvisar(
    venta: VentaCajaParaAviso,
    destino: string,
  ): Promise<void> {
    const ventana = await this.conversaciones.obtenerVentana(
      'whatsapp',
      destino,
    );
    // Sin chat con el bot en las últimas 24 h, WhatsApp no deja escribirle.
    if (!ventana || !dentroDeLaVentana(ventana.ultimaInteraccion, new Date())) {
      return;
    }
    const { error } = await this.supabase
      .getClient()
      .from('pedidos')
      .update({ conversacion_id: ventana.conversacionId })
      .eq('id', venta.id)
      .is('conversacion_id', null);
    if (error) throw errorDeBase(error);

    const texto = textoVentaCaja(venta);
    await this.metaGraph.enviarMensajeSesion('whatsapp', destino, texto);
    await this.conversaciones.registrarMensaje(
      ventana.conversacionId,
      'saliente_bot',
      texto,
    );
    this.logger.log(`Venta de caja ${venta.id} ligada al chat y avisada.`);
  }
}
