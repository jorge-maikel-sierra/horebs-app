import { Injectable } from '@nestjs/common';
import {
  CatalogService,
  type ItemCarritoResuelto,
  type ProductoDto,
} from '../catalog/catalog.service';
import type {
  ClienteBotDto,
  PedidoDeConversacion,
} from '../pedidos/pedidos.tipos';
import { MS_POR_HORA } from '../common/tiempo';
import { pesos } from './resumen-pedido';
import { buscarProductoUnico } from './busqueda-productos';
import { normalizarConsulta } from './intenciones-whatsapp';
import { PedidosComprobantesService } from '../pedidos/pedidos-comprobantes.service';
import { PedidosConsultasService } from '../pedidos/pedidos-consultas.service';
import { TEXTO_PEDIR_NOMBRE } from './checkout-whatsapp';
import { TEXTO_PEDIR_DIRECCION } from './checkout-preguntas.service';
import { ConversacionesService } from './conversaciones.service';
import type {
  CanalMensajeria,
  CheckoutWhatsapp,
  ItemCarritoPendiente,
} from './conversaciones.tipos';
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
    private readonly comprobantes: PedidosComprobantesService,
  ) {}

  /** El carrito de la conversación resuelto con el catálogo, para editarlo. */
  async carritoEditable(
    canal: CanalMensajeria,
    identificador: string,
  ): Promise<{
    carrito: ItemCarritoPendiente[];
    disponibles: ItemCarritoResuelto[];
    productos: ProductoDto[];
  }> {
    const carrito = await this.conversaciones.obtenerCarrito(
      canal,
      identificador,
    );
    const [{ disponibles }, productos] = await Promise.all([
      this.catalog.resolverCarrito(carrito),
      this.catalog.getProductos(),
    ]);
    return { carrito, disponibles, productos };
  }

  /** Pasa a transferencia el pedido en curso de la conversación; false si no hay o ya lo era. */
  async pasarPedidoATransferencia(conversacionId: string): Promise<boolean> {
    const pedidoId = await this.pedidoEnCurso(conversacionId);
    return pedidoId ? this.comprobantes.pasarATransferencia(pedidoId) : false;
  }

  /** Pasa a efectivo el pedido en curso si era transferencia sin comprobante; false si no. */
  async pasarPedidoAEfectivo(conversacionId: string): Promise<boolean> {
    const pedidoId = await this.pedidoEnCurso(conversacionId);
    return pedidoId ? this.comprobantes.pasarAEfectivo(pedidoId) : false;
  }

  productos(): Promise<ProductoDto[]> {
    return this.catalog.getProductos();
  }

  carritoDeVariante(varianteId: string): Promise<PedidoRepetible> {
    return this.catalog.resolverCarrito([{ varianteId, cantidad: 1 }]);
  }

  /**
   * El carrito de una mitad y mitad ya cotizada: la variante que se cobra, la
   * otra mitad y la nota que deja escrito en el pedido qué lleva.
   */
  async carritoMitad(
    varianteId: string,
    varianteMitadId: string,
  ): Promise<PedidoRepetible & { nota: string | null }> {
    const [cobrada, otra] = await Promise.all([
      this.catalog.resolverCarrito([
        { varianteId, cantidad: 1, varianteMitadId },
      ]),
      this.catalog.resolverCarrito([
        { varianteId: varianteMitadId, cantidad: 1 },
      ]),
    ]);
    const pizza = cobrada.disponibles[0];
    const mitad = otra.disponibles[0];
    if (!pizza || !mitad)
      return { disponibles: [], noDisponibles: 1, nota: null };
    return {
      disponibles: cobrada.disponibles,
      noDisponibles: 0,
      nota:
        `Pizza ${pizza.varianteNombre} mitad ${pizza.productoNombre} y mitad ${mitad.productoNombre}. ` +
        `Se cobra el sabor de mayor valor: ${pizza.productoNombre}, ${pesos(pizza.precio)}.`,
    };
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
   * "¿Cuánto es?" / "¿cuánto es con el domicilio?" mientras se arma el pedido:
   * el total real del carrito. En la dirección y el nombre va con la misma
   * pregunta; en los demás pasos la repite quien llama. null si no aplica.
   */
  async respuestaTotal(
    ctx: { canal?: string; identificadorExterno: string },
    checkout: CheckoutWhatsapp,
    texto: string,
  ): Promise<string | null> {
    if (checkout.paso === 'pago' || !pideTotalConDomicilio(texto)) return null;
    // "¿Cuánto es la hawaiana?" nombra un producto: no pregunta por el carrito.
    const productos = await this.catalog.getProductos();
    if (buscarProductoUnico(texto, productos).encontrado) return null;
    const carrito = await this.conversaciones.obtenerCarrito(
      ctx.canal === 'messenger' || ctx.canal === 'instagram'
        ? ctx.canal
        : 'whatsapp',
      ctx.identificadorExterno,
    );
    const { disponibles } = await this.catalog.resolverCarrito(carrito);
    const conDomicilio = checkout.modalidad
      ? checkout.modalidad === 'domicilio'
      : /\b(domicilio|envio)\b/.test(normalizarConsulta(texto));
    const total = textoTotalConDomicilio(disponibles, conDomicilio);
    if (!total) return null;
    const pidiendo = {
      direccion: TEXTO_PEDIR_DIRECCION,
      nombre: TEXTO_PEDIR_NOMBRE,
    }[checkout.paso as string];
    return pidiendo ? `${total}\n\n${pidiendo}` : total;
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

  anotarEnPedido(pedidoId: string, nota: string): Promise<void> {
    return this.consultas.agregarNota(pedidoId, nota);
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
