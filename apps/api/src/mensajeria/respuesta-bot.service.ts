import { Injectable } from '@nestjs/common';
import type { ItemCarritoResuelto } from '../catalog/catalog.service';
import { AtencionDeterministaService } from './atencion-determinista.service';
import { MENSAJE_DERIVACION } from './aviso-equipo.service';
import { ConversacionesService } from './conversaciones.service';
import type { ConversacionCompleta } from './conversaciones.tipos';
import { GeminiService } from './gemini.service';
import { MetaGraphService } from './meta-graph.service';
import { textoEquipoFueraDeHorario } from './reaviso-derivacion';
import { equipoAtendiendoAhora } from './retorno-al-bot';
import { BOTONES_ARMAR_PEDIDO } from './opciones-social';
import type { EventoEntrante } from './parseo-webhook';

/** Carrito del catálogo de WhatsApp ya cruzado con lo que hay en la base. */
export interface CarritoValidado {
  disponibles: ItemCarritoResuelto[];
  noDisponibles: number;
}

export const TEXTO_RETOMAR_PEDIDO =
  '¿Seguimos con tu pedido? 🛒 Lo que ya elegiste sigue guardado.';

/**
 * Cómo responde el bot a un mensaje que sí le toca: primero lo determinístico
 * (checkout por botones, pedido por botones y respuestas fijas) y, si no
 * aplica, Gemini.
 */
@Injectable()
export class RespuestaBotService {
  constructor(
    private readonly gemini: GeminiService,
    private readonly metaGraph: MetaGraphService,
    private readonly conversaciones: ConversacionesService,
    private readonly determinista: AtencionDeterministaService,
  ) {}

  /** Sin poder leer el chat, el bot responde como siempre. */
  private async equipoAtendiendo(conversacionId: string): Promise<boolean> {
    const mensajes = await this.conversaciones
      .listarMensajes(conversacionId)
      .catch(() => []);
    return equipoAtendiendoAhora(mensajes, new Date());
  }

  async responder(
    evento: EventoEntrante,
    conversacion: ConversacionCompleta,
    carrito: CarritoValidado | null,
  ): Promise<void> {
    if (await this.equipoAtendiendo(conversacion.id)) return;
    // Solo cuando el bot va a responder: Meta pide no mostrar "escribiendo…"
    // si no va a llegar una respuesta.
    this.metaGraph.marcarLeidoEscribiendo(
      evento.canal,
      evento.identificadorExterno,
      evento.mensajeId ?? undefined,
    );
    if (await this.determinista.atender(evento, conversacion, carrito)) {
      return;
    }

    const respuesta = await this.gemini.responder(
      {
        canal: evento.canal,
        identificadorExterno: evento.identificadorExterno,
        telefono: evento.telefono ?? conversacion.telefono ?? null,
        conversacionId: conversacion.id,
      },
      evento.texto,
    );
    // null = la herramienta (ej. el botón de catálogo) ya mandó el mensaje
    // y ya lo dejó registrado ella misma (ver gemini.service.ts).
    if (
      respuesta !== null &&
      !(await this.repiteDerivacion(conversacion.id, respuesta))
    ) {
      await this.metaGraph.enviarMensajeSesion(
        evento.canal,
        evento.identificadorExterno,
        respuesta,
      );
      await this.conversaciones.registrarMensaje(
        conversacion.id,
        'saliente_bot',
        respuesta,
      );
      if (respuesta.includes(MENSAJE_DERIVACION)) {
        await this.avisarHorarioEquipo(evento, conversacion);
      }
    }
    await this.retomarPedido(evento, conversacion);
  }

  /** "Ya le avisé al equipo" justo después del mismo aviso: no se repite (8 dic 2026). */
  private async repiteDerivacion(
    conversacionId: string,
    respuesta: string,
  ): Promise<boolean> {
    if (respuesta !== MENSAJE_DERIVACION) return false;
    const mensajes = await this.conversaciones.listarMensajes(conversacionId);
    const ultimoBot = mensajes.filter((m) => m.direccion === 'saliente_bot');
    return ultimoBot.at(-1)?.texto === MENSAJE_DERIVACION;
  }

  /** El modelo pasó el chat a una persona antes de abrir: desde qué hora le contestan. */
  private async avisarHorarioEquipo(
    evento: EventoEntrante,
    conversacion: ConversacionCompleta,
  ): Promise<void> {
    const texto = textoEquipoFueraDeHorario(new Date());
    if (!texto) return;
    await this.metaGraph.enviarMensajeSesion(
      evento.canal,
      evento.identificadorExterno,
      texto,
    );
    await this.conversaciones.registrarMensaje(
      conversacion.id,
      'saliente_bot',
      texto,
    );
  }

  /**
   * Messenger e Instagram: si el cliente preguntó algo a mitad del pedido por
   * botones (porciones, domicilio…), Gemini le contesta pero no sabe en qué
   * paso iba. En producción el carrito quedó abandonado así: se le ofrecen de
   * nuevo los botones para seguir. Con el checkout ya empezado no hace falta:
   * ese flujo atiende sus propias respuestas.
   */
  private async retomarPedido(
    evento: EventoEntrante,
    conversacion: ConversacionCompleta,
  ): Promise<void> {
    if (evento.canal === 'whatsapp') return;
    const id = evento.identificadorExterno;
    const [carrito, checkout] = await Promise.all([
      this.conversaciones.obtenerCarrito(evento.canal, id),
      this.conversaciones.obtenerCheckout(evento.canal, id),
    ]);
    if (carrito.length === 0 || checkout) return;
    await this.metaGraph.enviarBotones(
      evento.canal,
      id,
      TEXTO_RETOMAR_PEDIDO,
      BOTONES_ARMAR_PEDIDO,
    );
    await this.conversaciones.registrarMensaje(
      conversacion.id,
      'saliente_bot',
      TEXTO_RETOMAR_PEDIDO,
    );
  }
}
