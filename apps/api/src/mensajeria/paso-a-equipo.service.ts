import { Injectable } from '@nestjs/common';
import { MENSAJE_DERIVACION } from './aviso-equipo.service';
import { CheckoutEnviosService } from './checkout-envios.service';
import type { ContextoCheckout } from './checkout-whatsapp';
import { DerivacionBotService } from './derivacion-bot.service';
import { textoEquipoFueraDeHorario } from './reaviso-derivacion';

/** Pasa la conversación a una persona sin que decida el modelo, y se lo dice al cliente. */
@Injectable()
export class PasoAEquipoService {
  constructor(
    private readonly derivacion: DerivacionBotService,
    private readonly envios: CheckoutEnviosService,
  ) {}

  /** Solo le contesta al cliente, sin pasar la conversación. */
  avisar(ctx: ContextoCheckout, mensaje: string): Promise<void> {
    return this.envios.texto(ctx, mensaje);
  }

  async derivar(
    ctx: ContextoCheckout,
    mensaje: string = MENSAJE_DERIVACION,
  ): Promise<void> {
    await this.derivacion.derivar({
      canal: ctx.canal ?? 'whatsapp',
      identificadorExterno: ctx.identificadorExterno,
      telefono: ctx.telefono ?? null,
      conversacionId: ctx.conversacionId,
    });
    // El 8 dic 2026 un cliente recibió "ya le avisé al equipo" tras cada
    // "Ok" mientras una persona lo atendía: el chat sí se pasa, el texto no se repite.
    const [ultimo] = await this.envios.ultimosMensajesBot(ctx);
    if (ultimo === mensaje) return;
    await this.envios.texto(ctx, mensaje);
    const fueraDeHorario = textoEquipoFueraDeHorario(new Date());
    if (fueraDeHorario) await this.envios.texto(ctx, fueraDeHorario);
  }
}
