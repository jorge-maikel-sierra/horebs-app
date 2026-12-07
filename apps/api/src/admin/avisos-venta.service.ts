import { Injectable, Logger } from '@nestjs/common';
import { MailService } from '../mail/mail.service';
import { ConversionesCajaService } from '../mensajeria/conversiones-caja.service';
import { waIdColombia } from '../mensajeria/conversiones-meta.service';
import { OrigenConversacionService } from '../mensajeria/origen-conversacion.service';
import { AvisoVentaCajaService } from '../mensajeria/aviso-venta-caja.service';
import type {
  FilaClienteVenta,
  FilaPedidoVenta,
  ItemVentaCalculado,
  OrigenVenta,
} from './pedidos-admin.tipos';

/** Por dónde puede cerrar la caja una venta que empezó en el chat del bot. */
const ORIGENES_DE_WHATSAPP: (OrigenVenta | null)[] = [
  'whatsapp',
  'whatsapp_bot',
  null,
];

/**
 * Lo que sale hacia afuera cuando el POS registra una venta. Ninguno espera ni
 * puede tumbar la venta: el Purchase a Meta (por el anuncio Click-to-WhatsApp
 * si el cliente llegó así, y si no con sus datos cifrados), el anuncio del
 * que vino el cliente para el panel, la confirmación por el chat del bot si
 * el pedido se cerró ahí y el correo al domiciliario.
 */
@Injectable()
export class AvisosVentaService {
  private readonly logger = new Logger(AvisosVentaService.name);

  constructor(
    private readonly mail: MailService,
    private readonly conversionesCaja: ConversionesCajaService,
    private readonly origenes: OrigenConversacionService,
    private readonly avisoChat: AvisoVentaCajaService,
  ) {}

  avisar(venta: {
    pedido: FilaPedidoVenta;
    cliente: FilaClienteVenta;
    items: ItemVentaCalculado[];
    notas: string | null;
  }): void {
    const { pedido, cliente, items, notas } = venta;
    this.conversionesCaja.avisarVenta({
      pedidoId: pedido.id,
      total: Number(pedido.total),
      modalidad: pedido.modalidad,
      origen: pedido.origen_venta,
      creadoEn: new Date(pedido.created_at),
      cliente,
      items: items.map((i) => ({
        varianteId: i.variante_id,
        cantidad: i.cantidad,
      })),
    });
    this.ligarAnuncio(pedido, cliente);
    this.avisoChat.avisar(pedido, cliente.telefono);

    if (pedido.modalidad !== 'domicilio' || !pedido.direccion_entrega) return;
    this.mail.enviarNotificacionDomicilio({
      pedidoId: pedido.id,
      clienteNombre: cliente.nombre,
      clienteTelefono: cliente.telefono,
      direccionEntrega: pedido.direccion_entrega,
      items: items.map((i) => ({
        cantidad: i.cantidad,
        nombre: i.variante_nombre
          ? `${i.producto_nombre} (${i.variante_nombre})`
          : i.producto_nombre,
        precioUnitario: i.precio_unitario,
      })),
      costoDomicilio: pedido.costo_domicilio,
      metodoPago: pedido.metodo_pago,
      total: pedido.total,
      notas,
    });
  }

  /**
   * Fire-and-forget: si el cliente le escribió al bot desde un anuncio, la
   * venta de caja queda ligada a ese anuncio en el panel de marketing.
   */
  private ligarAnuncio(
    pedido: FilaPedidoVenta,
    cliente: FilaClienteVenta,
  ): void {
    const waId = waIdColombia(cliente.telefono);
    if (!waId || !ORIGENES_DE_WHATSAPP.includes(pedido.origen_venta)) return;
    this.origenes
      .vincularVentaCaja({
        waId,
        pedidoId: pedido.id,
        creadoEn: new Date(pedido.created_at),
      })
      .then((ligada) => {
        if (ligada) {
          this.logger.log(`Venta de caja ${pedido.id} ligada a su anuncio.`);
        }
      })
      .catch((err: Error) =>
        this.logger.error(
          `No se pudo ligar la venta ${pedido.id} a su anuncio: ${err.message}`,
        ),
      );
  }
}
