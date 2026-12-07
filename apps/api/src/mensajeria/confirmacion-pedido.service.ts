import { Injectable } from '@nestjs/common';
import { CheckoutEnviosService } from './checkout-envios.service';
import { textoConfirmacionPedido } from './confirmacion-pedido';
import type { ContextoCheckout, MetodoPagoBot } from './checkout-whatsapp';
import { ConversionesMetaService } from './conversiones-meta.service';
import { PagoBoldService } from './pago-bold.service';
import { TrasPedidoService } from './tras-pedido.service';

/**
 * Lo que el cliente recibe al terminar el checkout: la confirmación del pedido
 * y, si paga con tarjeta, el enlace de Bold para cobrarlo en el momento. El
 * pedido queda marcado con el anuncio o enlace del que llegó el cliente y en
 * Messenger se le pide aceptar los mensajes de marketing.
 */
@Injectable()
export class ConfirmacionPedidoService {
  constructor(
    private readonly envios: CheckoutEnviosService,
    private readonly pagoBold: PagoBoldService,
    private readonly trasPedido: TrasPedidoService,
    private readonly conversiones: ConversionesMetaService,
  ) {}

  /** Cierra el checkout y confirma. Devuelve true si el cobro quedó pendiente de pago. */
  async confirmar(
    ctx: ContextoCheckout,
    datos: {
      nombre: string | undefined;
      pedido: { id: string; total: number };
      programadoPara: string | null | undefined;
      metodo: MetodoPagoBot;
      esDomicilio?: boolean;
    },
  ): Promise<boolean> {
    const canal = ctx.canal ?? 'whatsapp';
    this.trasPedido.vincularOrigen(
      canal,
      ctx.identificadorExterno,
      datos.pedido.id,
    );
    this.conversiones.avisarPedido('OrderCreated', {
      canal,
      identificadorExterno: ctx.identificadorExterno,
      pedidoId: datos.pedido.id,
      total: datos.pedido.total,
    });
    await this.envios.limpiar(ctx);
    await this.envios.reiniciarModelo(ctx);
    const enlacePago =
      datos.metodo === 'tarjeta'
        ? await this.pagoBold.iniciarCobro(datos.pedido, canal)
        : null;
    await this.envios.texto(
      ctx,
      textoConfirmacionPedido({ ...datos, enlacePago }),
    );
    this.trasPedido.pedirSuscripcion(canal, ctx.identificadorExterno);
    return Boolean(enlacePago);
  }

  async noSePudoRegistrar(ctx: ContextoCheckout): Promise<void> {
    await this.envios.texto(
      ctx,
      'No pude registrar tu pedido 😕 Ya le avisé al equipo y una persona te escribe por acá en un momento.',
    );
  }
}
