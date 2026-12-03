import { Injectable } from '@nestjs/common';
import { PushService } from '../push/push.service';
import { ArchivosChatService } from './archivos-chat.service';
import type {
  ConversacionCompleta,
  MensajeConversacion,
} from './conversaciones.tipos';
import type { EventoEntrante } from './parseo-webhook';

/** Lo que dispara un mensaje del cliente ya guardado, sin demorar la respuesta. */
@Injectable()
export class EfectosEntranteService {
  constructor(
    private readonly archivos: ArchivosChatService,
    private readonly push: PushService,
  ) {}

  aplicar(
    conversacion: ConversacionCompleta,
    mensaje: MensajeConversacion,
    media?: EventoEntrante['media'],
  ): void {
    this.push.avisarMensaje(conversacion, mensaje.texto);
    if (media) this.archivos.guardarEnSegundoPlano(mensaje, media);
  }
}
