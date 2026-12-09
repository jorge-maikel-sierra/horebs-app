import { Injectable, Logger } from '@nestjs/common';
import { PushService } from '../push/push.service';
import { ArchivosChatService } from './archivos-chat.service';
import type {
  ConversacionCompleta,
  MensajeConversacion,
} from './conversaciones.tipos';
import type { EntregaWhatsapp } from './entregas-whatsapp';
import type { EventoEntrante } from './parseo-webhook';
import {
  esBajaDePlantillas,
  PreferenciasContactoService,
} from './preferencias-contacto.service';

/** Lo que dispara un mensaje del cliente ya guardado, sin demorar la respuesta. */
@Injectable()
export class EfectosEntranteService {
  private readonly logger = new Logger(EfectosEntranteService.name);

  constructor(
    private readonly archivos: ArchivosChatService,
    private readonly push: PushService,
    private readonly preferencias: PreferenciasContactoService,
  ) {}

  /** `evento.media` es el adjunto original (la transcripción lo quita del evento). */
  aplicar(
    conversacion: ConversacionCompleta,
    mensaje: MensajeConversacion,
    evento: EventoEntrante,
  ): void {
    this.push.avisarMensaje(conversacion, mensaje.texto);
    if (evento.media)
      this.archivos.guardarEnSegundoPlano(mensaje, evento.media);
    // La baja vale aunque una persona esté atendiendo la conversación.
    if (esBajaDePlantillas(evento)) this.darDeBaja(evento, conversacion);
  }

  /** Estados de entrega de las plantillas (webhook `statuses`). */
  registrarEntregas(entregas: EntregaWhatsapp[]): void {
    if (entregas.length === 0) return;
    this.preferencias
      .registrarEntregas(entregas)
      .catch((err: Error) =>
        this.logger.error(
          `No se pudieron guardar las entregas de plantillas: ${err.message}`,
        ),
      );
  }

  private darDeBaja(
    evento: EventoEntrante,
    conversacion: ConversacionCompleta,
  ): void {
    this.preferencias
      .darDeBaja(evento.identificadorExterno, conversacion.id)
      .catch((err: Error) =>
        this.logger.error(
          `No se pudo dar de baja de las plantillas: ${err.message}`,
        ),
      );
  }
}
