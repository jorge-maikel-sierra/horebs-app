import { Injectable, Logger } from '@nestjs/common';
import type { CanalMensajeria } from './conversaciones.tipos';
import { OrigenConversacionService } from './origen-conversacion.service';
import { SuscripcionesMessengerService } from './suscripciones-messenger.service';

/**
 * Lo que se hace aparte al confirmar un pedido del bot, sin frenar la
 * confirmación: marcar el pedido con el anuncio del que llegó el cliente y,
 * en Messenger, pedirle que acepte los mensajes de marketing.
 */
@Injectable()
export class TrasPedidoService {
  private readonly logger = new Logger(TrasPedidoService.name);

  constructor(
    private readonly origenes: OrigenConversacionService,
    private readonly suscripciones: SuscripcionesMessengerService,
  ) {}

  /** Fire-and-forget: es un dato para medir; no debe frenar la confirmación. */
  vincularOrigen(
    canal: CanalMensajeria,
    identificadorExterno: string,
    pedidoId: string,
  ): void {
    void this.origenes
      .vincularPedido(canal, identificadorExterno, pedidoId)
      .catch((err: Error) =>
        this.logger.error(
          `No se pudo copiar el origen al pedido ${pedidoId}: ${err.message}`,
        ),
      );
  }

  /** Después del mensaje de confirmación, para que la tarjeta quede debajo. */
  pedirSuscripcion(canal: CanalMensajeria, identificadorExterno: string): void {
    if (canal !== 'messenger') return;
    this.suscripciones.pedirTrasPedido(identificadorExterno);
  }
}
