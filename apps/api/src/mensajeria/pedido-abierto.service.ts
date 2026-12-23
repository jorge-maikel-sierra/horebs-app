import { Injectable } from '@nestjs/common';
import { CheckoutEnviosService } from './checkout-envios.service';
import { CheckoutHistorialService } from './checkout-historial.service';
import { CheckoutPreguntasService } from './checkout-preguntas.service';
import type { ContextoCheckout } from './checkout-whatsapp';
import {
  leerCambioEfectivo,
  notaDeCambio,
  TEXTO_PIDE_BILLETE,
  textoBilleteNoAlcanza,
  textoCambioAnotado,
} from './cambio-efectivo';
import {
  esPreguntaPorElPedido,
  respuestaEstadoPedido,
} from './estado-pedido-cliente';
import {
  BOTONES_DUDA,
  contarDuda,
  MAX_DUDAS_POR_PASO,
  pedidoConValorVigente,
  TEXTO_PEDIDO_CORREGIDO,
  textoDuda,
  textoTotalPedido,
} from './pedido-abierto';
import { PasoAEquipoService } from './paso-a-equipo.service';

/**
 * Lo que el bot de Messenger e Instagram contesta sin el modelo cuando el
 * cliente ya tiene un pedido armándose o recién hecho: dudas sobre el valor,
 * "corregir pedido", "¿ya salió?" y el paso a una persona.
 */
@Injectable()
export class PedidoAbiertoService {
  constructor(
    private readonly envios: CheckoutEnviosService,
    private readonly preguntas: CheckoutPreguntasService,
    private readonly historial: CheckoutHistorialService,
    private readonly equipo: PasoAEquipoService,
  ) {}

  /** Hay un checkout en curso o productos en el carrito. */
  async hayPedidoAbierto(ctx: ContextoCheckout): Promise<boolean> {
    if (await this.envios.obtener(ctx)) return true;
    return (await this.envios.obtenerCarrito(ctx)).length > 0;
  }

  /** Abierto, o ya creado esta noche y todavía sin entregar. */
  async hayPedidoAbiertoOReciente(ctx: ContextoCheckout): Promise<boolean> {
    return (
      (await this.hayPedidoAbierto(ctx)) ||
      (await this.historial.pedidoEnCurso(ctx.conversacionId)) !== null
    );
  }

  /**
   * "¿No son 45 mil?" en medio del checkout: el resumen con los valores
   * reales y los botones para corregir o hablar con una persona. A la
   * segunda duda en el mismo paso pasa a una persona. false sin checkout.
   */
  async atenderDuda(ctx: ContextoCheckout): Promise<boolean> {
    const checkout = await this.envios.obtener(ctx);
    if (!checkout || checkout.pausado) return false;
    if (contarDuda(checkout) >= MAX_DUDAS_POR_PASO) {
      await this.envios.guardar(ctx, checkout);
      await this.equipo.derivar(ctx);
      return true;
    }
    const resumen = await this.preguntas.resumenActual(ctx, checkout);
    if (!resumen) return false;
    await this.envios.guardar(ctx, checkout);
    await this.envios.textoConOpciones(ctx, textoDuda(resumen), BOTONES_DUDA);
    return true;
  }

  /** "Corregir pedido": borra el pedido en curso y la sesión del modelo. */
  async corregir(ctx: ContextoCheckout): Promise<void> {
    await this.envios.limpiar(ctx);
    await this.envios.reiniciarModelo(ctx);
    await this.envios.texto(ctx, TEXTO_PEDIDO_CORREGIDO);
  }

  /** "¿Ya salió?": el estado real del último pedido. false si no hay uno de esta noche. */
  async contarEstado(ctx: ContextoCheckout): Promise<boolean> {
    const pedido = await this.historial.ultimoPedido(ctx.conversacionId);
    if (!pedido) return false;
    const { texto, derivar } = respuestaEstadoPedido(pedido);
    if (derivar) {
      await this.equipo.derivar(ctx, texto);
    } else {
      await this.envios.texto(ctx, texto);
    }
    return true;
  }

  /** "¿Ya salió?" o "vuelto para billete de 50" con un pedido por entregar. */
  async atenderPedidoEnCurso(
    ctx: ContextoCheckout,
    texto: string,
  ): Promise<boolean> {
    if (esPreguntaPorElPedido(texto)) return this.contarEstado(ctx);
    return this.anotarCambio(ctx, texto);
  }

  /**
   * "Vuelto para billete de 50": se anota en el pedido y se le dice cuánto
   * cambio lleva el domiciliario. false si no habla de cambio o no hay pedido
   * por entregar.
   */
  async anotarCambio(ctx: ContextoCheckout, texto: string): Promise<boolean> {
    const cambio = leerCambioEfectivo(texto);
    if (!cambio || (await this.hayPedidoAbierto(ctx))) return false;
    const pedido = await this.historial.ultimoPedido(ctx.conversacionId);
    if (!pedido || ['entregado', 'cancelado'].includes(pedido.estado)) {
      return false;
    }
    if (pedido.canal === 'pos' || pedido.modalidad !== 'domicilio') {
      return false;
    }
    if (cambio.billete === null) {
      await this.envios.texto(ctx, TEXTO_PIDE_BILLETE);
      return true;
    }
    if (cambio.billete < pedido.total) {
      await this.envios.texto(ctx, textoBilleteNoAlcanza(pedido.total));
      return true;
    }
    await this.historial.anotarEnPedido(
      pedido.id,
      notaDeCambio(cambio.billete, pedido.total),
    );
    await this.envios.texto(
      ctx,
      textoCambioAnotado(cambio.billete, pedido.total),
    );
    return true;
  }

  /** "¿Cuánto es?" con el pedido ya hecho esta noche: su total real. false si no aplica. */
  async contarTotal(ctx: ContextoCheckout): Promise<boolean> {
    if (await this.hayPedidoAbierto(ctx)) return false;
    const pedido = await this.historial.ultimoPedido(ctx.conversacionId);
    if (!pedidoConValorVigente(pedido)) return false;
    await this.envios.texto(ctx, textoTotalPedido(pedido));
    return true;
  }

  /**
   * "Hola" con un pedido de esta noche todavía sin entregar: el estado del
   * pedido, no la bienvenida de cliente nuevo (6 dic 2026). false si no hay.
   */
  async saludarConPedidoEnCurso(ctx: ContextoCheckout): Promise<boolean> {
    const pedido = await this.historial.ultimoPedido(ctx.conversacionId);
    if (!pedido || ['entregado', 'cancelado'].includes(pedido.estado)) {
      return false;
    }
    const { texto } = respuestaEstadoPedido(pedido);
    await this.envios.texto(ctx, `¡Hola de nuevo! 👋 ${texto}`);
    return true;
  }

  derivar(ctx: ContextoCheckout, mensaje?: string): Promise<void> {
    return this.equipo.derivar(ctx, mensaje);
  }

  avisar(ctx: ContextoCheckout, mensaje: string): Promise<void> {
    return this.equipo.avisar(ctx, mensaje);
  }
}
