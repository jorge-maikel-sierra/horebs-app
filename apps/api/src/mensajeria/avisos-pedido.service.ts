import { Injectable, Logger } from '@nestjs/common';
import { PedidosConsultasService } from '../pedidos/pedidos-consultas.service';
import type { PedidoParaAvisoDto } from '../pedidos/pedidos.tipos';
import {
  dentroDeLaVentana,
  hayIncidenteReciente,
  textoAvisoEstado,
  waId,
} from './avisos-pedido';
import { AvisoEquipoService } from './aviso-equipo.service';
import { ConversacionesService } from './conversaciones.service';
import { MetaGraphService } from './meta-graph.service';
import type { CanalMensajeria } from './conversaciones.tipos';
import { MS_POR_MINUTO } from '../common/tiempo';
import { UltimoPorClave } from './ultimo-por-clave';

// Estados marcados seguidos dentro de esta ventana dan un solo aviso: el último.
const MINUTOS_AGRUPAR_AVISOS = 2;

/**
 * Avisos al cliente sobre su pedido del bot: cada cambio de estado desde el panel.
 * Si el cliente no escribió en las últimas 24h, Meta los descartaría (error 100),
 * así que se verifica la ventana antes de enviar.
 */
@Injectable()
export class AvisosPedidoService {
  private readonly logger = new Logger(AvisosPedidoService.name);
  private readonly ultimoAviso = new UltimoPorClave(
    MINUTOS_AGRUPAR_AVISOS * MS_POR_MINUTO,
  );

  constructor(
    private readonly pedidos: PedidosConsultasService,
    private readonly conversaciones: ConversacionesService,
    private readonly metaGraph: MetaGraphService,
    private readonly avisoEquipo: AvisoEquipoService,
  ) {}

  /**
   * Fire-and-forget: un aviso que falla nunca rompe el cambio de estado. Sale
   * a los 2 minutos con el estado que tenga el pedido en ese momento, así una
   * ráfaga de cambios (horno, en camino, entregado) da un solo aviso.
   */
  notificarEstado(pedidoId: string): void {
    this.ultimoAviso.programar(pedidoId, () => {
      this.enviarAvisoEstado(pedidoId).catch((err) =>
        this.logger.error(
          `No se pudo avisar el estado del pedido ${pedidoId}: ${(err as Error).message}`,
        ),
      );
    });
  }

  private async enviarAvisoEstado(pedidoId: string): Promise<void> {
    const pedido = await this.pedidos.datosParaAviso(pedidoId);
    if (!pedido || !pedido.telefono) return;
    const canalesValidos: string[] = ['whatsapp', 'messenger', 'instagram'];
    if (!canalesValidos.includes(pedido.canal)) return;
    const texto = textoAvisoEstado(
      pedido,
      pedido.estado === 'entregado' && (await this.huboIncidente(pedido)),
    );
    if (!texto) return;

    if (pedido.canal === 'whatsapp') {
      await this.enviarAvisoWhatsapp(pedidoId, pedido, texto);
      return;
    }
    await this.enviarAvisoSocial(pedidoId, pedido, texto);
  }

  /** El chat del cliente tiene una imagen o una queja reciente: no se le pide la reseña. */
  private async huboIncidente(pedido: PedidoParaAvisoDto): Promise<boolean> {
    const canal = pedido.canal as CanalMensajeria;
    const ventana =
      canal === 'whatsapp'
        ? await this.conversaciones.obtenerVentana(
            canal,
            waId(pedido.telefono ?? ''),
          )
        : await this.conversaciones.obtenerVentanaPorTelefono(
            canal,
            pedido.telefono ?? '',
          );
    if (!ventana) return false;
    // Sin poder leer el chat se avisa igual: la reseña no vale un aviso perdido.
    const mensajes = await this.conversaciones
      .listarMensajes(ventana.conversacionId)
      .catch(() => []);
    return hayIncidenteReciente(mensajes, new Date());
  }

  private async enviarAvisoWhatsapp(
    pedidoId: string,
    pedido: PedidoParaAvisoDto,
    texto: string,
  ): Promise<void> {
    const destino = waId(pedido.telefono ?? '');
    const ventana = await this.conversaciones.obtenerVentana(
      'whatsapp',
      destino,
    );
    if (!ventana || !dentroDeLaVentana(ventana.ultimaInteraccion, new Date())) {
      this.logger.warn(
        `Pedido ${pedidoId} → ${pedido.estado}: el cliente no escribió en 24h, WhatsApp no permite avisarle sin plantilla.`,
      );
      return;
    }
    await this.metaGraph.enviarMensajeSesion('whatsapp', destino, texto);
    await this.conversaciones.registrarMensaje(
      ventana.conversacionId,
      'saliente_bot',
      texto,
    );
    this.logger.log(`Pedido ${pedidoId} → ${pedido.estado}: aviso enviado.`);
  }

  private async enviarAvisoSocial(
    pedidoId: string,
    pedido: PedidoParaAvisoDto,
    texto: string,
  ): Promise<void> {
    const canal = pedido.canal as CanalMensajeria;
    const telefono = pedido.telefono ?? '';
    const ventana = await this.conversaciones.obtenerVentanaPorTelefono(
      canal,
      telefono,
    );
    const ahora = new Date();
    const enVentana =
      Boolean(ventana) && dentroDeLaVentana(ventana!.ultimaInteraccion, ahora);

    if (!enVentana) {
      this.avisoEquipo.notificarVentanaCerrada({
        canal,
        identificadorExterno:
          ventana?.identificadorExterno ?? pedido.telefono ?? '',
        telefono: pedido.telefono,
        conversacionId: ventana?.conversacionId,
        pedidoId,
        estadoPedido: pedido.estado,
      });
      return;
    }

    const destino = ventana?.identificadorExterno ?? telefono;
    await this.metaGraph.enviarMensajeSesion(canal, destino, texto);
    await this.conversaciones.registrarMensaje(
      ventana!.conversacionId,
      'saliente_bot',
      texto,
    );
    this.logger.log(`Pedido ${pedidoId} → ${pedido.estado}: aviso enviado.`);
  }
}
