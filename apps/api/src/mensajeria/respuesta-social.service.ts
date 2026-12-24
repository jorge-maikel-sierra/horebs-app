import { Injectable } from '@nestjs/common';
import { CheckoutEnviosService } from './checkout-envios.service';
import type { ContextoCheckout } from './checkout-whatsapp';
import type { ConversacionCompleta } from './conversaciones.tipos';
import {
  BOTON_SOCIAL,
  BOTONES_INICIO,
  PREFIJO_CATEGORIA,
} from './opciones-social';
import type { EventoEntrante } from './parseo-webhook';
import { esPreguntaPorElPedido } from './estado-pedido-cliente';
import { esDudaDelPedido, respuestaCortaConPedido } from './pedido-abierto';
import { PedidoAbiertoService } from './pedido-abierto.service';
import { PedidoSocialService } from './pedido-social.service';
import { leerPedidoCorto } from './pedido-corto';
import { preguntaDeAnuncio } from './preguntas-anuncio';
import {
  detectarIntenciones,
  textoDeIntencion,
  type IntencionFija,
} from './respuestas-fijas';
import { VitrinaSocialService } from './vitrina-social.service';

const INTENCION_DE_BOTON = new Map<string, IntencionFija>([
  [BOTON_SOCIAL.menu, 'menu'],
  [BOTON_SOCIAL.pedir, 'pedir'],
  [BOTON_SOCIAL.horario, 'horario'],
  [BOTON_SOCIAL.descuento, 'descuento'],
  [BOTON_SOCIAL.humano, 'humano'],
]);

const PEDIR_PRODUCTO = /^quiero pedir (.+)$/i;

/**
 * Cómo atiende el bot a un cliente de Messenger o Instagram sin pasar por el
 * modelo: botones del pedido, categorías, menú de inicio y las preguntas que
 * más se repiten (descuento, horario, ubicación, domicilio, precios…). Lo que
 * no reconoce lo deja pasar (false) y responde Gemini.
 */
@Injectable()
export class RespuestaSocialService {
  constructor(
    private readonly envios: CheckoutEnviosService,
    private readonly pedido: PedidoSocialService,
    private readonly vitrina: VitrinaSocialService,
    private readonly abierto: PedidoAbiertoService,
  ) {}

  /** true si el mensaje ya quedó atendido. */
  async atender(
    evento: EventoEntrante,
    conversacion: ConversacionCompleta,
  ): Promise<boolean> {
    const ctx: ContextoCheckout = {
      canal: evento.canal,
      identificadorExterno: evento.identificadorExterno,
      conversacionId: conversacion.id,
      mensajeId: evento.mensajeId,
      telefono: evento.telefono ?? conversacion.telefono ?? null,
    };
    if (evento.entrada?.tipo === 'boton') {
      return this.atenderBoton(ctx, evento.entrada.id);
    }
    const producto = PEDIR_PRODUCTO.exec(evento.texto.trim());
    if (producto && (await this.pedido.iniciarProducto(ctx, producto[1]))) {
      return true;
    }
    if (await this.pedido.pedidoCorto(ctx, evento.texto)) return true;
    if (await this.preguntarSabor(ctx, evento.texto)) return true;
    if (await this.conPedidoAbierto(ctx, evento.texto)) return true;
    return this.responderFijas(ctx, evento.texto);
  }

  /** Un tamaño suelto sin una pizza clara en la conversación: se pregunta el sabor. */
  private async preguntarSabor(
    ctx: ContextoCheckout,
    texto: string,
  ): Promise<boolean> {
    const corto = leerPedidoCorto(texto);
    if (!corto || (await this.envios.obtener(ctx))) return false;
    await this.vitrina.preguntarSabor(ctx, corto.medida.nombre);
    return true;
  }

  private async responderFijas(
    ctx: ContextoCheckout,
    texto: string,
  ): Promise<boolean> {
    const anuncio = preguntaDeAnuncio(texto);
    if (anuncio && (await this.vitrina.preguntaDeAnuncio(ctx, anuncio))) {
      return true;
    }
    const intenciones = await this.intencionesFijas(ctx, texto);
    if (intenciones.length === 0) return false;
    // Si pide una persona, lo demás lo contesta el equipo.
    const aResponder: IntencionFija[] = intenciones.includes('humano')
      ? ['humano']
      : intenciones;
    for (const intencion of aResponder) {
      await this.responder(ctx, intencion, texto);
    }
    return true;
  }

  /**
   * Con un pedido armándose, "listo" o "no" siguen el pedido (no son una
   * despedida), una duda del valor recibe el resumen real y "¿ya salió?" el
   * estado del último pedido. true si el mensaje ya quedó atendido.
   */
  private async conPedidoAbierto(
    ctx: ContextoCheckout,
    texto: string,
  ): Promise<boolean> {
    const corta = respuestaCortaConPedido(texto);
    if (corta) return this.respuestaCorta(ctx, corta);
    if (esDudaDelPedido(texto) && (await this.abierto.atenderDuda(ctx))) {
      return true;
    }
    return esPreguntaPorElPedido(texto) && this.abierto.contarEstado(ctx);
  }

  private async respuestaCorta(
    ctx: ContextoCheckout,
    corta: 'seguir' | 'agregar',
  ): Promise<boolean> {
    if (await this.pedido.retomarCheckout(ctx)) return true;
    if ((await this.envios.obtenerCarrito(ctx)).length === 0) return false;
    return this.atenderBoton(
      ctx,
      corta === 'seguir' ? BOTON_SOCIAL.fin : BOTON_SOCIAL.mas,
    );
  }

  /** La dirección del local no se contesta a quien está dando la suya en un pedido. */
  private async intencionesFijas(
    ctx: ContextoCheckout,
    texto: string,
  ): Promise<IntencionFija[]> {
    const intenciones = detectarIntenciones(texto);
    if (
      !intenciones.includes('ubicacion') ||
      !(await this.abierto.hayPedidoAbierto(ctx))
    ) {
      return intenciones;
    }
    return intenciones.filter((i) => i !== 'ubicacion');
  }

  private async atenderBoton(
    ctx: ContextoCheckout,
    id: string,
  ): Promise<boolean> {
    if (id.startsWith(PREFIJO_CATEGORIA)) {
      return this.vitrina.mostrarCategoria(
        ctx,
        id.slice(PREFIJO_CATEGORIA.length),
      );
    }
    if (id === BOTON_SOCIAL.corregir) {
      await this.abierto.corregir(ctx);
      await this.vitrina.enviarMenu(ctx, true);
      return true;
    }
    if (id === BOTON_SOCIAL.mas) {
      await this.vitrina.enviarMenu(ctx, false);
      return true;
    }
    const intencion = INTENCION_DE_BOTON.get(id);
    if (intencion) {
      await this.responder(ctx, intencion, '');
      return true;
    }
    return this.pedido.atenderBoton(ctx, id);
  }

  private async responder(
    ctx: ContextoCheckout,
    intencion: IntencionFija,
    texto: string,
  ): Promise<void> {
    if (intencion === 'humano') return this.pasarAUnaPersona(ctx);
    if (intencion === 'menu') return this.vitrina.enviarMenu(ctx, false);
    if (intencion === 'pedir') return this.vitrina.enviarMenu(ctx, true);
    if (intencion === 'precios') return this.vitrina.precios(ctx, texto);
    if (intencion === 'tamanos') return this.vitrina.tamanos(ctx, texto);
    if (intencion === 'saludo' && (await this.pedido.ofrecerLoMismo(ctx))) {
      return;
    }
    return this.enviarTextoFijo(ctx, intencion);
  }

  private async enviarTextoFijo(
    ctx: ContextoCheckout,
    intencion: IntencionFija,
  ): Promise<void> {
    const respuesta = textoDeIntencion(intencion, new Date());
    if (
      !respuesta ||
      (intencion === 'gracias' && (await this.yaAgradecio(ctx)))
    ) {
      return;
    }
    await this.envios.textoConOpciones(ctx, respuesta, BOTONES_INICIO);
  }

  /** El "con gusto" con los seis botones ya salió: no se repite en cada "ok". */
  private async yaAgradecio(ctx: ContextoCheckout): Promise<boolean> {
    const [ultimo] = await this.envios.ultimosMensajesBot(ctx);
    return (
      ultimo?.startsWith(textoDeIntencion('gracias', new Date()) ?? '') ?? false
    );
  }

  private pasarAUnaPersona(ctx: ContextoCheckout): Promise<void> {
    return this.abierto.derivar(ctx);
  }
}
