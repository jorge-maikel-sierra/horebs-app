import { Injectable } from '@nestjs/common';
import { CatalogService, type ProductoDto } from '../catalog/catalog.service';
import { estadoAtencion } from '../common/horario';
import { esAdicional } from './adicionales';
import { buscarProductoUnico } from './busqueda-productos';
import { CheckoutEnviosService } from './checkout-envios.service';
import {
  listaItems,
  textoLoMismo,
  type ContextoCheckout,
} from './checkout-whatsapp';
import { CheckoutWhatsappService } from './checkout-whatsapp.service';
import { OrigenConversacionService } from './origen-conversacion.service';
import { resolverPedidoCorto } from './pedido-corto';
import {
  BOTONES_LO_MISMO_SOCIAL,
  puedeOfrecerLoMismo,
} from './recompra-social';
import {
  BOTON_SOCIAL,
  BOTONES_INICIO,
  PREFIJO_CANTIDAD_SOCIAL,
  PREFIJO_PRODUCTO_SOCIAL,
  PREFIJO_VARIANTE_SOCIAL,
  botonesDeTamano,
  botonesTrasAnotar,
  leerCantidad,
  sumarItem,
} from './opciones-social';

// Un botón viejo de producto o cantidad, tocado con el checkout ya en curso,
// sumaba unidades y desordenaba los pasos (pasó en producción el 18 nov).
export const TEXTO_PEDIDO_EN_MARCHA =
  'Tu pedido ya va en marcha 🍕 Si quieres cambiarlo, escribe "cancelar" y lo armamos de nuevo.';

/**
 * El pedido de Messenger e Instagram por botones: producto → tamaño (que
 * ya lo agrega, con "Agregar otra" para sumar más) → "¿algo más?" y de ahí al checkout de siempre (modalidad,
 * dirección, nombre, teléfono, hora y pago). Nada de esto pasa por el modelo,
 * así que el cliente ve siempre las mismas opciones y los precios reales.
 */
@Injectable()
export class PedidoSocialService {
  constructor(
    private readonly catalog: CatalogService,
    private readonly origenes: OrigenConversacionService,
    private readonly checkout: CheckoutWhatsappService,
    private readonly envios: CheckoutEnviosService,
  ) {}

  /** "Quiero pedir <producto>": arranca el pedido. false si no es un producto del menú. */
  async iniciarProducto(
    ctx: ContextoCheckout,
    nombre: string,
  ): Promise<boolean> {
    const productos = await this.catalog.getProductos();
    const producto =
      productos.find((p) => p.nombre === nombre) ??
      buscarProductoUnico(nombre, productos).encontrado;
    if (!producto || esAdicional(producto.nombre)) return false;
    if (await this.checkoutEnCurso(ctx)) return true;
    await this.preguntarTamano(ctx, producto);
    return true;
  }

  /** Los ids ped:p / ped:v / ped:q / ped:fin / ped:vaciar / ped:repetir. false si el id no es de acá. */
  async atenderBoton(ctx: ContextoCheckout, id: string): Promise<boolean> {
    if (esBotonDeArmado(id) && (await this.checkoutEnCurso(ctx))) return true;
    if (id.startsWith(PREFIJO_PRODUCTO_SOCIAL)) {
      return this.productoPorId(ctx, id.slice(PREFIJO_PRODUCTO_SOCIAL.length));
    }
    if (id.startsWith(PREFIJO_VARIANTE_SOCIAL)) {
      return this.anotar(ctx, id.slice(PREFIJO_VARIANTE_SOCIAL.length), 1);
    }
    if (id.startsWith(PREFIJO_CANTIDAD_SOCIAL)) {
      const lectura = leerCantidad(id.slice(PREFIJO_CANTIDAD_SOCIAL.length));
      return (
        lectura !== null &&
        this.anotar(ctx, lectura.varianteId, lectura.cantidad)
      );
    }
    if (id === BOTON_SOCIAL.fin) return this.seguirConElPedido(ctx);
    if (id === BOTON_SOCIAL.vaciar) return this.vaciar(ctx);
    if (id === BOTON_SOCIAL.repetir) return this.repetir(ctx);
    return false;
  }

  /**
   * "1 grande" escrito justo después de mostrar un producto: se anota ese
   * producto en ese tamaño. false si no es eso, no hay un producto claro o
   * ya hay un checkout en curso (ahí manda el paso del checkout).
   */
  async pedidoCorto(ctx: ContextoCheckout, texto: string): Promise<boolean> {
    if (await this.envios.obtener(ctx)) return false;
    const pedido = resolverPedidoCorto(
      texto,
      await this.envios.ultimosMensajesBot(ctx),
      await this.catalog.getProductos(),
    );
    return (
      pedido !== null && this.anotar(ctx, pedido.varianteId, pedido.cantidad)
    );
  }

  /**
   * Al saludar en Messenger o Instagram: "¿Te mando lo mismo de la última vez?" con lo
   * de su último pedido por este chat. false si no aplica (otro canal,
   * cerrado, sin pedidos o con uno de esta misma noche).
   */
  async ofrecerLoMismo(ctx: ContextoCheckout): Promise<boolean> {
    const ahora = new Date();
    if (!ctx.canal || ctx.canal === 'whatsapp') return false;
    if (estadoAtencion(ahora) === 'cerrado') return false;
    const ultimo = await this.origenes.ultimoPedidoRepetible(
      ctx.conversacionId,
    );
    if (!ultimo || !puedeOfrecerLoMismo(ultimo.creadoEn, ahora)) return false;
    const { disponibles } = await this.catalog.resolverCarrito(ultimo.items);
    if (disponibles.length === 0) return false;
    await this.envios.textoConOpciones(
      ctx,
      textoLoMismo(null, disponibles),
      BOTONES_LO_MISMO_SOCIAL,
    );
    return true;
  }

  /** Repite la pregunta del paso en curso. false si no hay checkout (o lo atiende una persona). */
  retomarCheckout(ctx: ContextoCheckout): Promise<boolean> {
    return this.checkout.repreguntar(ctx);
  }

  /** Con el checkout en curso no se toca el carrito: se avisa y se repite la pregunta del paso. */
  private async checkoutEnCurso(ctx: ContextoCheckout): Promise<boolean> {
    if (!(await this.envios.obtener(ctx))) return false;
    await this.envios.texto(ctx, TEXTO_PEDIDO_EN_MARCHA);
    await this.checkout.repreguntar(ctx);
    return true;
  }

  private async productoPorId(
    ctx: ContextoCheckout,
    id: string,
  ): Promise<boolean> {
    const productos = await this.catalog.getProductos();
    const producto = productos.find((p) => p.id === id);
    if (!producto) return false;
    await this.preguntarTamano(ctx, producto);
    return true;
  }

  private async preguntarTamano(
    ctx: ContextoCheckout,
    producto: ProductoDto,
  ): Promise<void> {
    if (producto.variantes.length === 1) {
      await this.anotar(ctx, producto.variantes[0].id, 1);
      return;
    }
    await this.envios.botones(
      ctx,
      `¿De qué tamaño quieres la ${producto.nombre}? 🍕`,
      botonesDeTamano(producto),
    );
  }

  /** Suma al carrito y muestra cómo va, con "Agregar otra" del mismo tamaño. */
  private async anotar(
    ctx: ContextoCheckout,
    varianteId: string,
    cantidad: number,
  ): Promise<boolean> {
    if (!(await this.buscarVariante(varianteId))) return false;
    const actual = await this.envios.obtenerCarrito(ctx);
    const carrito = sumarItem(actual, varianteId, cantidad);
    await this.envios.guardarCarrito(ctx, carrito);
    const { disponibles } = await this.catalog.resolverCarrito(carrito);
    await this.envios.botones(
      ctx,
      `¡Anotado! ✅\n${listaItems(disponibles)}\n\n¿Quieres agregar algo más?`,
      botonesTrasAnotar(varianteId),
    );
    return true;
  }

  private async seguirConElPedido(ctx: ContextoCheckout): Promise<boolean> {
    const carrito = await this.envios.obtenerCarrito(ctx);
    if (carrito.length === 0) {
      await this.envios.textoConOpciones(
        ctx,
        'Todavía no tienes nada en tu pedido 🍕 ¿Qué quieres hacer?',
        BOTONES_INICIO,
      );
      return true;
    }
    const { disponibles, noDisponibles } =
      await this.catalog.resolverCarrito(carrito);
    await this.checkout.iniciar(ctx, disponibles, noDisponibles, null);
    return true;
  }

  private async vaciar(ctx: ContextoCheckout): Promise<boolean> {
    await this.envios.guardarCarrito(ctx, null);
    await this.envios.textoConOpciones(
      ctx,
      'Listo, vacié tu pedido. ¿Qué quieres hacer?',
      BOTONES_INICIO,
    );
    return true;
  }

  private async buscarVariante(varianteId: string): Promise<{
    producto: ProductoDto;
    variante: ProductoDto['variantes'][number];
  } | null> {
    const productos = await this.catalog.getProductos();
    for (const producto of productos) {
      const variante = producto.variantes.find((v) => v.id === varianteId);
      if (variante) return { producto, variante };
    }
    return null;
  }

  /**
   * "Repetir pedido": arma el carrito con lo del último pedido que salió de
   * esta conversación (con los precios de hoy) y sigue al checkout de siempre.
   */
  private async repetir(ctx: ContextoCheckout): Promise<boolean> {
    const items = await this.origenes.itemsDelUltimoPedido(ctx.conversacionId);
    if (items.length === 0) {
      await this.envios.textoConOpciones(
        ctx,
        'Todavía no tienes pedidos con nosotros por este chat 🍕 ¿Qué quieres hacer?',
        BOTONES_INICIO,
      );
      return true;
    }
    const { disponibles, noDisponibles } =
      await this.catalog.resolverCarrito(items);
    await this.checkout.iniciar(ctx, disponibles, noDisponibles, null);
    return true;
  }
}

function esBotonDeArmado(id: string): boolean {
  return [
    PREFIJO_PRODUCTO_SOCIAL,
    PREFIJO_VARIANTE_SOCIAL,
    PREFIJO_CANTIDAD_SOCIAL,
  ].some((prefijo) => id.startsWith(prefijo));
}
