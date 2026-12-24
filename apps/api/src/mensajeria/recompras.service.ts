import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { PedidosConsultasService } from '../pedidos/pedidos-consultas.service';
import type { PedidoParaAvisoDto } from '../pedidos/pedidos.tipos';
import { PuntosService } from '../clientes/puntos.service';
import { enVentanaDeRecompra, textoRecompra, waId } from './avisos-pedido';
import { BOTON } from './checkout-whatsapp';
import { ConversacionesService } from './conversaciones.service';
import { MetaGraphService } from './meta-graph.service';
import { BOTON_SOCIAL } from './opciones-social';
import type { CanalMensajeria } from './conversaciones.tipos';

const TITULO_LO_MISMO = '🍕 Pedir lo mismo';

/** A quién y con qué botón: en WhatsApp el teléfono; en Messenger e Instagram el id del chat. */
export function destinoRecompra(
  pedido: PedidoParaAvisoDto,
): { canal: CanalMensajeria; id: string; boton: string } | null {
  if (pedido.canal === 'messenger' || pedido.canal === 'instagram') {
    return pedido.identificadorChat
      ? {
          canal: pedido.canal,
          id: pedido.identificadorChat,
          boton: BOTON_SOCIAL.repetir,
        }
      : null;
  }
  return pedido.telefono
    ? { canal: 'whatsapp', id: waId(pedido.telefono), boton: BOTON.loMismo }
    : null;
}

/**
 * Invitación a repetir el pedido (WhatsApp, Messenger e Instagram) en la última hora de
 * la ventana de 24h. En Messenger fuera de esa ventana Meta no deja mandar
 * promociones sin una suscripción de mensajes de marketing.
 */
@Injectable()
export class RecomprasService {
  private readonly logger = new Logger(RecomprasService.name);

  constructor(
    private readonly pedidos: PedidosConsultasService,
    private readonly conversaciones: ConversacionesService,
    private readonly metaGraph: MetaGraphService,
    private readonly puntos: PuntosService,
  ) {}

  /** Corre cada 10 minutos para invitar a repetir pedidos en la última hora de la ventana. */
  @Cron('*/10 * * * *', { name: 'recompras-pedidos' })
  async enviarRecompras(): Promise<void> {
    const pedidos = await this.pedidos.pedidosParaRecompra();
    const ahora = new Date();
    for (const pedido of pedidos) {
      try {
        await this.enviarRecompra(pedido, ahora);
      } catch (err) {
        this.logger.error(
          `Error mandando la invitación a repetir del pedido ${pedido.id}: ${(err as Error).message}`,
        );
      }
    }
  }

  private async enviarRecompra(
    pedido: PedidoParaAvisoDto,
    ahora: Date,
  ): Promise<void> {
    const destino = destinoRecompra(pedido);
    if (!destino) return;
    const ventana = await this.conversaciones.obtenerVentana(
      destino.canal,
      destino.id,
    );
    if (
      !ventana ||
      ventana.estado === 'derivado' ||
      !enVentanaDeRecompra(ventana.ultimaInteraccion, ahora)
    ) {
      return;
    }
    if (!(await this.pedidos.reclamarRecompra(pedido.id))) return;
    const config = await this.puntos.obtenerConfiguracion();
    const texto = textoRecompra({
      ganados: pedido.puntosGanados ?? 0,
      saldo: pedido.puntosActuales ?? 0,
      valorPuntoPesos: config.valorPuntoPesos,
      minimoCanje: config.puntosMinimoCanje,
    });
    await this.metaGraph.enviarBotones(destino.canal, destino.id, texto, [
      { id: destino.boton, titulo: TITULO_LO_MISMO },
    ]);
    await this.conversaciones.registrarMensaje(
      ventana.conversacionId,
      'saliente_bot',
      `${texto}\n[${TITULO_LO_MISMO}]`,
    );
    this.logger.log(
      `Invitación a repetir enviada por ${destino.canal} — pedido ${pedido.id}`,
    );
  }
}
