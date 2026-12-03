import { Injectable } from '@nestjs/common';
import { CalculoPedidoBotService } from './calculo-pedido-bot.service';
import { CheckoutHistorialService } from './checkout-historial.service';
import type { PasoFunctionCall } from './gemini-cliente.service';
import { SIN_TOTAL_INVENTADO } from './gemini-prompt';
import { HerramientasBotService } from './herramientas-bot.service';
import type { ContextoHerramienta } from './herramientas-bot.tipos';
import { itemsEscritosDe } from './datos-pedido-bot';
import {
  pedidoMitadDeHerramienta,
  pedidoMitadDeItem,
  tamanoDichoPorCliente,
  TEXTO_TAMANO_SIN_DECIR,
  type PedidoMitadYMitad,
} from './pizza-mitad';
import { ResumenPedidoBotService } from './resumen-pedido-bot.service';

const LARGO_ID_CORTO = 8;

/**
 * El cliente ya tiene un pedido en curso de esta conversación: el modelo no
 * vuelve a calcularlo (el 21 nov 2026 un "le envío el capture al recibir"
 * terminó en un pedido duplicado).
 */
export function textoPedidoEnCurso(pedidoId: string): string {
  return `NO calcules otro pedido: este cliente ya tiene el pedido #${pedidoId.slice(0, LARGO_ID_CORTO)} en curso, creado hace poco en esta conversación. Si manda el comprobante, pregunta por la demora o da un dato del pedido, contéstale sobre ese pedido sin repetir el resumen. Si quiere cambiarlo, agregarle algo o hacer otro pedido aparte, llama a derivar_a_humano.`;
}

/** Qué hace el bot con cada herramienta que el modelo decide llamar. */
@Injectable()
export class DespachoHerramientasService {
  constructor(
    private readonly herramientas: HerramientasBotService,
    private readonly calculo: CalculoPedidoBotService,
    private readonly resumenes: ResumenPedidoBotService,
    private readonly historial: CheckoutHistorialService,
  ) {}

  /** true si alguna pizza mitad y mitad trae un tamaño que el cliente no dijo. */
  private async tamanoNoDicho(
    ctx: ContextoHerramienta,
    pedidos: PedidoMitadYMitad[],
  ): Promise<boolean> {
    if (pedidos.length === 0) return false;
    const delCliente = await this.historial.mensajesDelCliente(
      ctx.conversacionId,
    );
    return pedidos.some((p) => !tamanoDichoPorCliente(p.tamano, delCliente));
  }

  /**
   * Texto que se le devuelve al modelo como resultado de la herramienta.
   * `null` cuando `calcular_pedido` o `cotizar_pizza_mitad_y_mitad` ya le
   * mandaron su mensaje al cliente y no hay nada más que contestar.
   */
  async resultado(
    llamada: PasoFunctionCall,
    ctx: ContextoHerramienta,
    interaccionId: string,
  ): Promise<string | null> {
    if (llamada.name === 'cotizar_pizza_mitad_y_mitad') {
      return this.cotizarMitad(llamada, ctx, interaccionId);
    }
    if (llamada.name !== 'calcular_pedido') {
      return this.herramientas.ejecutar(llamada.name, llamada.arguments, ctx);
    }
    const mitades = itemsEscritosDe(llamada.arguments)
      .map(pedidoMitadDeItem)
      .filter((p) => p.sabor2 !== '');
    if (await this.tamanoNoDicho(ctx, mitades)) {
      return `${TEXTO_TAMANO_SIN_DECIR} ${SIN_TOTAL_INVENTADO}`;
    }
    const enCurso = await this.historial.pedidoEnCurso(ctx.conversacionId);
    if (enCurso) return textoPedidoEnCurso(enCurso);
    const calculo = await this.calculo.calcular(
      llamada.arguments,
      ctx.canal,
      ctx.identificadorExterno,
    );
    if (!calculo.ok) return calculo.texto;
    await this.resumenes.enviar(ctx, calculo, interaccionId, llamada.id);
    return null;
  }

  /** La cotización la manda el sistema; `null` si salió, o el error para el modelo. */
  private async cotizarMitad(
    llamada: PasoFunctionCall,
    ctx: ContextoHerramienta,
    interaccionId: string,
  ): Promise<string | null> {
    const pedido = pedidoMitadDeHerramienta(llamada.arguments);
    if (await this.tamanoNoDicho(ctx, [pedido])) {
      return `${TEXTO_TAMANO_SIN_DECIR} ${SIN_TOTAL_INVENTADO}`;
    }
    const mitad = await this.calculo.mitadYMitadDe(pedido);
    if (!mitad.ok) return `${mitad.error} ${SIN_TOTAL_INVENTADO}`;
    await this.resumenes.enviarCotizacionMitad(
      ctx,
      mitad.texto,
      interaccionId,
      llamada.id,
    );
    return null;
  }

  /** Pasa la conversación a una persona del equipo. */
  derivar(ctx: ContextoHerramienta): Promise<string> {
    return this.herramientas.ejecutar('derivar_a_humano', {}, ctx);
  }
}
