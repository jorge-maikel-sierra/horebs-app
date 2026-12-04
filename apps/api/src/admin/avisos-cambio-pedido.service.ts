import { Injectable } from '@nestjs/common';
import { AvisosPedidoService } from '../mensajeria/avisos-pedido.service';
import { ConversionesCajaService } from '../mensajeria/conversiones-caja.service';
import { ConversionesSocialService } from '../mensajeria/conversiones-social.service';
import { ventaDePedidoBot } from '../mensajeria/conversiones-whatsapp';
import { EntregaWebService } from './entrega-web.service';
import type { PedidoAdminDto } from './pedidos-admin.tipos';

/**
 * Lo que sale hacia afuera cuando el panel cambia el estado de un pedido.
 * Pedidos del bot: el cliente se entera por WhatsApp (AvisosPedidoService
 * ignora los de otros canales). Y el Purchase a Meta sale al entregar, no al
 * crear: un pedido del bot cancelado no es una venta. Va por el mismo camino
 * que las ventas del POS: con el `ctwa_clid` si el cliente llegó por un
 * anuncio en los últimos 7 días, y si no con su teléfono y nombre cifrados. Los pedidos de Messenger e Instagram mandan Purchase al
 * entregar y OrderCanceled al cancelar, ligados al cliente por la conversación.
 * Los del sitio web mandan el Purchase del servidor al entregar y un correo
 * que pide la reseña en Google.
 */
@Injectable()
export class AvisosCambioPedidoService {
  constructor(
    private readonly avisosPedido: AvisosPedidoService,
    private readonly conversionesCaja: ConversionesCajaService,
    private readonly conversionesSocial: ConversionesSocialService,
    private readonly entregaWeb: EntregaWebService,
  ) {}

  avisar(
    pedido: PedidoAdminDto,
    nuevo: string | undefined,
    anterior: string,
  ): void {
    if (nuevo === undefined || nuevo === anterior) return;
    this.avisosPedido.notificarEstado(pedido.id);
    if (nuevo === 'entregado' && pedido.canal === 'whatsapp') {
      this.conversionesCaja.avisarVenta(ventaDePedidoBot(pedido));
    }
    if (nuevo === 'entregado' && pedido.canal === 'web') {
      this.entregaWeb.avisarEntrega(pedido);
    }
    if (pedido.canal === 'messenger' || pedido.canal === 'instagram') {
      this.avisarSocial(pedido.id, nuevo);
    }
  }

  private avisarSocial(pedidoId: string, nuevo: string): void {
    if (nuevo === 'entregado') {
      this.conversionesSocial.avisarPedidoPorId('Purchase', pedidoId);
    } else if (nuevo === 'cancelado') {
      this.conversionesSocial.avisarPedidoPorId('OrderCanceled', pedidoId);
    }
  }
}
