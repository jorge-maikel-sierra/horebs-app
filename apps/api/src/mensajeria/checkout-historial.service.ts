import { Injectable } from '@nestjs/common';
import {
  CatalogService,
  type ItemCarritoResuelto,
} from '../catalog/catalog.service';
import type {
  ClienteBotDto,
  PedidoDeConversacion,
} from '../pedidos/pedidos.tipos';
import { MS_POR_HORA } from '../common/tiempo';
import { PedidosConsultasService } from '../pedidos/pedidos-consultas.service';
import { TEXTO_PEDIR_NOMBRE } from './checkout-whatsapp';
import { TEXTO_PEDIR_DIRECCION } from './checkout-preguntas.service';
import { ConversacionesService } from './conversaciones.service';
import type { CheckoutWhatsapp } from './conversaciones.tipos';
import {
  pideTotalConDomicilio,
  textoTotalConDomicilio,
} from './total-con-domicilio';

/** Un pedido de la misma noche: más atrás ya no se considera "en curso". */
const HORAS_PEDIDO_EN_CURSO = 6;

export interface PedidoRepetible {
  disponibles: ItemCarritoResuelto[];
  noDisponibles: number;
}

/** Lo que el checkout sabe del cliente por sus pedidos anteriores. */
@Injectable()
export class CheckoutHistorialService {
  constructor(
    private readonly catalog: CatalogService,
    private readonly consultas: PedidosConsultasService,
    private readonly conversaciones: ConversacionesService,
  ) {}

  carritoDeVariante(varianteId: string): Promise<PedidoRepetible> {
    return this.catalog.resolverCarrito([{ varianteId, cantidad: 1 }]);
  }

  /** Pidió hace poco (por cualquier vía): no se le ofrece ni se le revive otro pedido. */
  pidioHacePoco(telefono: string): Promise<boolean> {
    return this.consultas.tienePedidoReciente(telefono, HORAS_PEDIDO_EN_CURSO);
  }

  /** Pidió hace poco o una persona del equipo le escribió en las últimas horas. */
  async enAtencion(ctx: {
    identificadorExterno: string;
    conversacionId: string;
  }): Promise<boolean> {
    return (
      (await this.pidioHacePoco(ctx.identificadorExterno)) ||
      (await this.atendidoHacePoco(ctx.conversacionId))
    );
  }

  private async atendidoHacePoco(conversacionId: string): Promise<boolean> {
    const mensajes = await this.conversaciones.listarMensajes(conversacionId);
    const desde = Date.now() - HORAS_PEDIDO_EN_CURSO * MS_POR_HORA;
    return mensajes.some(
      (m) =>
        m.direccion === 'saliente_humano' &&
        new Date(m.created_at).getTime() > desde,
    );
  }

  /**
   * "¿Cuánto es con el domicilio?" mientras se pide la dirección o el nombre:
   * el total real del carrito y la misma pregunta. null si no aplica.
   */
  async respuestaTotal(
    ctx: { canal?: string; identificadorExterno: string },
    checkout: CheckoutWhatsapp,
    texto: string,
  ): Promise<string | null> {
    const pidiendo = {
      direccion: TEXTO_PEDIR_DIRECCION,
      nombre: TEXTO_PEDIR_NOMBRE,
    }[checkout.paso as string];
    if (!pidiendo || !pideTotalConDomicilio(texto)) return null;
    const carrito = await this.conversaciones.obtenerCarrito(
      ctx.canal === 'messenger' || ctx.canal === 'instagram'
        ? ctx.canal
        : 'whatsapp',
      ctx.identificadorExterno,
    );
    const { disponibles } = await this.catalog.resolverCarrito(carrito);
    const total = textoTotalConDomicilio(
      disponibles,
      checkout.modalidad === 'domicilio',
    );
    return total ? `${total}\n\n${pidiendo}` : null;
  }

  cliente(telefono: string): Promise<ClienteBotDto | null> {
    return this.consultas.clientePorTelefono(telefono);
  }

  /**
   * Su último pedido cruzado con lo que hoy hay en el catálogo. Sin pedidos
   * anteriores devuelve vacío, igual que si ninguno sigue disponible.
   */
  /** Id del pedido que esta conversación todavía tiene en curso, si lo hay. */
  pedidoEnCurso(conversacionId: string): Promise<string | null> {
    return this.consultas.pedidoEnCursoDeConversacion(
      conversacionId,
      HORAS_PEDIDO_EN_CURSO,
    );
  }

  /** El último pedido de esta conversación (cualquier estado) de la misma noche. */
  ultimoPedido(conversacionId: string): Promise<PedidoDeConversacion | null> {
    return this.consultas.ultimoPedidoDeConversacion(
      conversacionId,
      HORAS_PEDIDO_EN_CURSO,
    );
  }

  /** Lo que el cliente escribió en esta conversación, en orden. */
  async mensajesDelCliente(conversacionId: string): Promise<string[]> {
    const mensajes = await this.conversaciones.listarMensajes(conversacionId);
    return mensajes
      .filter((m) => m.direccion === 'entrante')
      .map((m) => m.texto);
  }

  async ultimoPedidoRepetible(telefono: string): Promise<PedidoRepetible> {
    const ultimo = await this.consultas.ultimoPedidoPorTelefono(telefono);
    if (!ultimo) return { disponibles: [], noDisponibles: 0 };
    return this.catalog.resolverCarrito(ultimo.items);
  }
}
