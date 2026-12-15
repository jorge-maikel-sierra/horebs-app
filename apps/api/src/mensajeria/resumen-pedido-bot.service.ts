import { Injectable, Logger } from '@nestjs/common';
import type { ResultadoCalculo } from './calculo-pedido-bot.service';
import { BOTON_MITAD_OTRO, botonMitad } from './checkout-whatsapp';
import { CheckoutEnviosService } from './checkout-envios.service';
import { CheckoutWhatsappService } from './checkout-whatsapp.service';
import { ConversacionesService } from './conversaciones.service';
import { GeminiClienteService } from './gemini-cliente.service';
import type { ContextoHerramienta } from './herramientas-bot.tipos';

type CalculoListo = Extract<ResultadoCalculo, { ok: true }>;

/**
 * El resumen del pedido que calcula `calcular_pedido`: lo manda el sistema
 * (no el modelo) y a Gemini solo se le avisa que ya salió.
 */
@Injectable()
export class ResumenPedidoBotService {
  private readonly logger = new Logger(ResumenPedidoBotService.name);

  constructor(
    private readonly cliente: GeminiClienteService,
    private readonly conversaciones: ConversacionesService,
    private readonly checkout: CheckoutWhatsappService,
    private readonly envios: CheckoutEnviosService,
  ) {}

  /**
   * Manda el resumen armado por código y le avisa a Gemini que ya se envió.
   * Pasa al checkout con botones (teléfono si falta, hora y pago) en los tres
   * canales: el pedido se crea con un toque, sin que el modelo intervenga y
   * sin sacar al cliente del chat. Lo que Gemini conteste al aviso no se
   * manda al cliente.
   */
  async enviar(
    ctx: ContextoHerramienta,
    calculo: CalculoListo,
    interaccionId: string,
    llamadaId: string,
  ): Promise<void> {
    const { canal, identificadorExterno, conversacionId } = ctx;
    const resumen = await this.checkout.ofrecerPagoDesdeCalculo({
      canal,
      telefono: ctx.telefono,
      identificadorExterno,
      conversacionId,
      items: calculo.items,
      checkout: { paso: 'pago', ...calculo.datos },
    });
    this.logger.log(
      `id=${identificadorExterno} herramienta=calcular_pedido → resumen enviado por el sistema`,
    );
    await this.avisar(ctx, {
      herramienta: 'calcular_pedido',
      aviso: `El sistema ya le mandó al cliente este resumen y los botones del método de pago — no lo repitas:\n${resumen}\nCuando el cliente elija el método de pago, el sistema crea el pedido solo. Si escribe el método de pago en vez de tocar el botón, también lo toma el sistema.`,
      interaccionId,
      llamadaId,
    });
  }

  /**
   * El precio de una mitad y mitad lo manda el sistema con los dos sabores
   * que entendió el modelo: el 27 nov 2026 el modelo cotizó Horebs Especial
   * en vez de Hawaiana y le contó al cliente otra cosa. Escrito tal cual, el
   * cliente ve el sabor equivocado y lo corrige.
   */
  async enviarCotizacionMitad(
    ctx: ContextoHerramienta,
    mitad: { texto: string; varianteId: string; varianteMitadId: string },
    interaccionId: string,
    llamadaId: string,
  ): Promise<void> {
    const cotizacion = mitad.texto;
    // El 13 y 14 dic 2026 la cotización era solo texto: el cliente repetía todo
    // y el modelo volvía a cotizar o lo pasaba a una persona (3 chats). Con el
    // botón el carrito queda armado con los dos sabores.
    await this.envios.botones(
      { ...ctx, mensajeId: null },
      `${cotizacion}\n¿Te la anoto así?`,
      [
        {
          id: botonMitad(mitad.varianteId, mitad.varianteMitadId),
          titulo: 'Sí, anotarla',
        },
        { id: BOTON_MITAD_OTRO, titulo: 'Otro sabor' },
      ],
    );
    this.logger.log(
      `id=${ctx.identificadorExterno} herramienta=cotizar_pizza_mitad_y_mitad → cotización enviada por el sistema`,
    );
    await this.avisar(ctx, {
      herramienta: 'cotizar_pizza_mitad_y_mitad',
      aviso: `El sistema ya le mandó al cliente esta cotización y le preguntó si se la anota — no la repitas:\n${cotizacion}\nSi el cliente la quiere, ponla en items de calcular_pedido con producto = el primer sabor y segundo_sabor = el otro. Si dice que es otro sabor, vuelve a cotizar con el sabor que nombró.`,
      interaccionId,
      llamadaId,
    });
  }

  /**
   * El cliente pidió mitad y mitad sin decir el tamaño: el sistema le manda el
   * precio de cada tamaño, sacado del catálogo, y le pregunta cuál quiere.
   */
  async enviarTamanosMitad(
    ctx: ContextoHerramienta,
    cotizacion: string,
    llamada: { herramienta: string; interaccionId: string; llamadaId: string },
  ): Promise<void> {
    await this.envios.texto({ ...ctx, mensajeId: null }, cotizacion);
    this.logger.log(
      `id=${ctx.identificadorExterno} herramienta=${llamada.herramienta} → precios por tamaño del mitad y mitad enviados por el sistema`,
    );
    await this.avisar(ctx, {
      ...llamada,
      aviso: `El cliente no había dicho el tamaño. El sistema ya le mandó estos precios y le preguntó de qué tamaño la quiere — no los repitas ni elijas el tamaño por él:\n${cotizacion}\nCuando diga el tamaño, vuelve a llamar ${llamada.herramienta} con ese tamaño.`,
    });
  }

  /** Le cuenta a Gemini lo que el sistema ya le mandó al cliente; su respuesta no llega al cliente. */
  private async avisar(
    ctx: ContextoHerramienta,
    datos: {
      herramienta: string;
      aviso: string;
      interaccionId: string;
      llamadaId: string;
    },
  ): Promise<void> {
    const { herramienta, aviso: texto, interaccionId, llamadaId } = datos;
    const { canal, identificadorExterno } = ctx;
    try {
      const aviso = await this.cliente.llamar({
        model: this.cliente.modelo,
        previous_interaction_id: interaccionId,
        input: {
          type: 'function_result',
          call_id: llamadaId,
          name: herramienta,
          result: [{ type: 'text', text: texto }],
        },
      });
      await this.conversaciones.guardarInteraccionGemini(
        canal,
        identificadorExterno,
        aviso.id,
      );
    } catch (err) {
      // El cliente ya tiene su mensaje: si Gemini no responde, se guarda
      // la interacción previa y la conversación sigue igual.
      this.logger.warn(
        `id=${identificadorExterno} no se pudo avisar a Gemini de ${herramienta}: ${(err as Error).message}`,
      );
      await this.conversaciones.guardarInteraccionGemini(
        canal,
        identificadorExterno,
        interaccionId,
      );
    }
  }
}
