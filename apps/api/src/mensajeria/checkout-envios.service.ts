import { Injectable, Logger } from '@nestjs/common';
import { obtenerCapacidades } from './capacidades-canal';
import type { ContextoCheckout } from './checkout-whatsapp';
import {
  ConversacionesService,
  type CheckoutWhatsapp,
  type ItemCarritoPendiente,
} from './conversaciones.service';
import { ConversionesMetaService } from './conversiones-meta.service';
import { InteresProductoService } from './interes-producto.service';
import type { EventoConversacion } from './conversiones-social';
import {
  TEXTO_SIN_CATALOGO,
  interactivoBotones,
  type BotonRespuesta,
} from './mensajes-interactivos';
import { imagenAptaWhatsapp } from './imagen-whatsapp';
import { MetaGraphService } from './meta-graph.service';

import { telefonoEnMensajes } from './telefono-escrito';
/**
 * Lo que el checkout le manda al cliente por WhatsApp y cómo deja el hilo:
 * cada mensaje saliente se registra en la conversación, y el estado del
 * checkout (y el carrito) se guarda o se limpia acá.
 */
@Injectable()
export class CheckoutEnviosService {
  private readonly logger = new Logger(CheckoutEnviosService.name);

  constructor(
    private readonly conversaciones: ConversacionesService,
    private readonly metaGraph: MetaGraphService,
    private readonly conversiones: ConversionesMetaService,
    private readonly interes: InteresProductoService,
  ) {}

  /** El producto que vio el cliente: no frena la respuesta si no se puede guardar. */
  marcarInteres(ctx: ContextoCheckout, productoId: string): void {
    this.interes
      .marcar(ctx.conversacionId, productoId)
      .catch((err: unknown) =>
        this.logger.warn(
          `No se pudo guardar el producto visto: ${err instanceof Error ? err.message : String(err)}`,
        ),
      );
  }

  ultimosMensajesBot(ctx: ContextoCheckout): Promise<string[]> {
    return this.interes.ultimosMensajesBot(ctx.conversacionId);
  }

  async texto(ctx: ContextoCheckout, texto: string): Promise<void> {
    await this.metaGraph.enviarMensajeSesion(
      ctx.canal ?? 'whatsapp',
      ctx.identificadorExterno,
      texto,
    );
    await this.registrar(ctx, texto);
  }

  async botones(
    ctx: ContextoCheckout,
    cuerpo: string,
    botones: BotonRespuesta[],
  ): Promise<void> {
    await this.metaGraph.enviarBotones(
      ctx.canal ?? 'whatsapp',
      ctx.identificadorExterno,
      cuerpo,
      botones,
    );
    await this.registrar(ctx, conOpciones(cuerpo, botones));
  }

  /**
   * Botones con la foto del producto arriba. Si la foto no sirve para
   * WhatsApp (o no hay, o es otro canal) salen los mismos botones sin foto.
   */
  async tarjeta(
    ctx: ContextoCheckout,
    tarjeta: {
      cuerpo: string;
      imagenUrl: string | null;
      botones: BotonRespuesta[];
    },
  ): Promise<void> {
    const { cuerpo, imagenUrl, botones } = tarjeta;
    const conFoto =
      (ctx.canal ?? 'whatsapp') === 'whatsapp' &&
      !!imagenUrl &&
      (await imagenAptaWhatsapp(imagenUrl));
    if (!conFoto) {
      await this.botones(ctx, cuerpo, botones);
      return;
    }
    try {
      await this.metaGraph.enviarInteractivo(
        ctx.identificadorExterno,
        interactivoBotones(cuerpo, botones, imagenUrl),
      );
    } catch (err) {
      this.logger.warn(
        `La foto no salió, van los botones sin ella: ${err instanceof Error ? err.message : String(err)}`,
      );
      await this.botones(ctx, cuerpo, botones);
      return;
    }
    await this.registrar(ctx, conOpciones(cuerpo, botones));
  }

  /**
   * Texto con opciones rápidas. Si el texto no cabe en un solo mensaje del
   * canal (Instagram admite 1000 bytes), va aparte y las opciones en uno corto.
   */
  async textoConOpciones(
    ctx: ContextoCheckout,
    texto: string,
    opciones: BotonRespuesta[],
  ): Promise<void> {
    const canal = ctx.canal ?? 'whatsapp';
    const limite = obtenerCapacidades(canal).maxBytesTexto;
    if (Buffer.byteLength(texto, 'utf8') <= limite) {
      await this.botones(ctx, texto, opciones);
      return;
    }
    await this.texto(ctx, texto);
    await this.botones(ctx, '¿Qué quieres hacer?', opciones);
  }

  async lista(
    ctx: ContextoCheckout,
    cuerpo: string,
    boton: string,
    filas: BotonRespuesta[],
  ): Promise<void> {
    await this.metaGraph.enviarLista(
      ctx.canal ?? 'whatsapp',
      ctx.identificadorExterno,
      {
        cuerpo,
        boton,
        filas,
      },
    );
    await this.registrar(ctx, conOpciones(cuerpo, filas));
  }

  async catalogo(ctx: ContextoCheckout): Promise<void> {
    const enviado = await this.metaGraph.enviarCatalogo(
      ctx.canal ?? 'whatsapp',
      ctx.identificadorExterno,
    );
    if (enviado === 'catalogo') this.avisarMeta(ctx, 'ViewContent');
    await this.registrar(
      ctx,
      enviado === 'catalogo'
        ? 'Menú enviado como catálogo de WhatsApp.'
        : TEXTO_SIN_CATALOGO,
    );
  }

  /** El checkout en curso del cliente, o null si no tiene uno. */
  obtener(ctx: ContextoCheckout): Promise<CheckoutWhatsapp | null> {
    return this.conversaciones.obtenerCheckout(
      ctx.canal ?? 'whatsapp',
      ctx.identificadorExterno,
    );
  }

  obtenerCarrito(ctx: ContextoCheckout): Promise<ItemCarritoPendiente[]> {
    return this.conversaciones.obtenerCarrito(
      ctx.canal ?? 'whatsapp',
      ctx.identificadorExterno,
    );
  }

  /** null vacía el carrito. */
  async guardarCarrito(
    ctx: ContextoCheckout,
    items: ItemCarritoPendiente[] | null,
  ): Promise<void> {
    await this.conversaciones.guardarCarrito(
      ctx.canal ?? 'whatsapp',
      ctx.identificadorExterno,
      items,
    );
    if (!items?.length) return;
    this.avisarMeta(ctx, 'AddToCart');
    this.interes
      .marcarCarrito(ctx.conversacionId)
      .catch((err: unknown) =>
        this.logger.warn(
          `No se pudo marcar el carrito: ${err instanceof Error ? err.message : String(err)}`,
        ),
      );
  }

  /** Paso del embudo para la API de conversiones (WhatsApp solo si llegó por un anuncio). */
  avisarMeta(ctx: ContextoCheckout, evento: EventoConversacion): void {
    this.conversiones.avisarConversacion(
      evento,
      ctx.canal ?? 'whatsapp',
      ctx.identificadorExterno,
    );
  }

  /** Cuándo se le mandó la oferta del 10% (null si nunca). */
  ofertaEnviadaEn(ctx: ContextoCheckout): Promise<string | null> {
    return this.conversaciones.obtenerOfertaEnviada(
      ctx.canal ?? 'whatsapp',
      ctx.identificadorExterno,
    );
  }

  async guardar(
    ctx: ContextoCheckout,
    checkout: CheckoutWhatsapp,
  ): Promise<void> {
    await this.conversaciones.guardarCheckout(
      ctx.canal ?? 'whatsapp',
      ctx.identificadorExterno,
      checkout,
    );
  }

  async guardarTelefono(
    ctx: ContextoCheckout,
    telefono: string,
  ): Promise<void> {
    await this.conversaciones.guardarTelefono(
      ctx.canal ?? 'whatsapp',
      ctx.identificadorExterno,
      telefono,
    );
  }

  /** El último celular que el cliente escribió en sus `ultimos` mensajes (todos si no se dice). */
  async telefonoEscrito(
    ctx: ContextoCheckout,
    ultimos?: number,
  ): Promise<string | null> {
    const mensajes = await this.conversaciones.listarMensajes(
      ctx.conversacionId,
    );
    const delCliente = mensajes
      .filter((m) => m.direccion === 'entrante')
      .map((m) => m.texto);
    return telefonoEnMensajes(
      ultimos ? delCliente.slice(-ultimos) : delCliente,
    );
  }

  /**
   * El pedido ya existe: el modelo deja de "recordar" que lo estaba armando.
   * El 27 nov 2026, con el historial viejo, a un "¿ya salió?" el modelo
   * volvió a pedir los datos y armó un pedido duplicado.
   */
  async reiniciarModelo(ctx: ContextoCheckout): Promise<void> {
    await this.conversaciones.reiniciarInteraccionGemini(
      ctx.canal ?? 'whatsapp',
      ctx.identificadorExterno,
    );
  }

  /** Cierra el checkout: borra el paso en curso y el carrito pendiente. */
  async limpiar(ctx: ContextoCheckout): Promise<void> {
    const canal = ctx.canal ?? 'whatsapp';
    await this.conversaciones.guardarCheckout(
      canal,
      ctx.identificadorExterno,
      null,
    );
    await this.conversaciones.guardarCarrito(
      canal,
      ctx.identificadorExterno,
      null,
    );
  }

  /** Deja en el historial de la conversación lo que se le mandó al cliente. */
  async registrar(ctx: ContextoCheckout, texto: string): Promise<void> {
    await this.conversaciones.registrarMensaje(
      ctx.conversacionId,
      'saliente_bot',
      texto,
    );
  }
}

/** El texto con los títulos de los botones, tal como queda en el historial. */
function conOpciones(cuerpo: string, opciones: BotonRespuesta[]): string {
  return `${cuerpo}\n[${opciones.map((o) => o.titulo).join(' · ')}]`;
}
