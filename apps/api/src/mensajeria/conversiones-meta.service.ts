import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseService } from '../supabase/supabase.service';
import { OrigenConversacionService } from './origen-conversacion.service';
import { ConversionesSocialService } from './conversiones-social.service';
import {
  esCanalSocial,
  type EventoConversacion,
  type EventoPedido,
} from './conversiones-social';
import {
  claveCtwa,
  ctwaVigente,
  payloadEventoWhatsapp,
  type EventoWhatsapp,
} from './conversiones-whatsapp';
import { enviarEventoUnaVez, postearEventoMeta } from './eventos-meta';

const DIGITOS_TELEFONO_COLOMBIA = 10;

interface EventoParaEnviar {
  evento: EventoWhatsapp;
  /** Clave de idempotencia: el clic del anuncio (embudo) o el pedido. */
  referenciaId: string;
  ctwaClid: string;
  valor?: number;
}

interface PedidoDelChat {
  canal: string;
  identificadorExterno: string;
  pedidoId: string;
  total: number;
}

/**
 * Conversions API for Business Messaging (Click-to-WhatsApp): le avisa a
 * Meta qué hizo dentro del chat quien llegó por un anuncio (vio el menú,
 * armó carrito, empezó el pedido, pidió, compró), usando el `ctwa_clid` que
 * llega en el `referral` del primer mensaje. Así Meta puede optimizar la
 * campaña hacia gente que compra y no solo hacia gente que escribe. Es
 * también la puerta única del embudo del chat: Messenger e Instagram se
 * pasan a `ConversionesSocialService`.
 * https://developers.facebook.com/docs/marketing-api/conversions-api/business-messaging
 *
 * Reglas de diseño:
 * - Nunca rompe el flujo del que lo llama (bot, alta de pedido): todos los
 *   métodos públicos tragan y loguean el error.
 * - Meta NO deduplica eventos de mensajería, así que la idempotencia vive
 *   acá, en `eventos_meta_enviados`: los pasos del embudo una vez por clic de
 *   anuncio, los pedidos una vez por pedido.
 * - El `ctwa_clid` vale 7 días (ventana de atribución por clic de Meta).
 * - Sin configuración completa el servicio queda apagado (no-op) en vez de
 *   fallar — se puede desplegar antes de tener el token.
 */
@Injectable()
export class ConversionesMetaService {
  private readonly logger = new Logger(ConversionesMetaService.name);
  private readonly version: string;
  private readonly token?: string;
  private readonly datasetId?: string;
  private readonly wabaId?: string;

  constructor(
    private readonly config: ConfigService,
    private readonly supabase: SupabaseService,
    private readonly origenes: OrigenConversacionService,
    private readonly social: ConversionesSocialService,
  ) {
    this.version = this.config.get<string>('META_GRAPH_API_VERSION') ?? 'v21.0';
    // El token de WhatsApp puede no tener el permiso
    // `whatsapp_business_manage_events`; por eso hay uno propio, y el de
    // WhatsApp solo es respaldo.
    this.token =
      this.config.get<string>('META_CAPI_ACCESS_TOKEN') ??
      this.config.get<string>('WHATSAPP_ACCESS_TOKEN');
    this.datasetId = this.config.get<string>('META_DATASET_ID');
    this.wabaId = this.config.get<string>('WHATSAPP_BUSINESS_ACCOUNT_ID');

    if (!this.token || !this.datasetId || !this.wabaId) {
      this.logger.warn(
        'META_CAPI_ACCESS_TOKEN (o WHATSAPP_ACCESS_TOKEN), META_DATASET_ID o WHATSAPP_BUSINESS_ACCOUNT_ID no configuradas — la API de conversiones de mensajería está apagada.',
      );
    }
  }

  /** Cliente listo para comprar: el bot lo derivó a una persona. */
  notificarLead(canal: string, identificadorExterno: string): Promise<void> {
    return this.notificarConversacion(
      'LeadSubmitted',
      canal,
      identificadorExterno,
    );
  }

  /**
   * Paso del embudo dentro del chat. WhatsApp cuenta una vez por clic de
   * anuncio y solo si el cliente llegó por uno; Messenger e Instagram van
   * por su propio servicio (otro dataset y otros ids).
   */
  async notificarConversacion(
    evento: EventoConversacion,
    canal: string,
    identificadorExterno: string,
  ): Promise<void> {
    if (esCanalSocial(canal)) {
      this.social.avisarConversacion(evento, canal, identificadorExterno);
      return;
    }
    if (canal !== 'whatsapp') return;
    await this.protegido(evento, async () => {
      const ctwa = await this.ctwaVigente(identificadorExterno);
      if (!ctwa) return;
      await this.enviarUnaVez({
        evento,
        referenciaId: claveCtwa(ctwa),
        ctwaClid: ctwa,
      });
    });
  }

  /** Pedido recién creado por el bot (OrderCreated), con su valor. */
  async notificarPedido(
    evento: EventoPedido,
    pedido: PedidoDelChat,
  ): Promise<void> {
    if (esCanalSocial(pedido.canal)) {
      this.social.avisarPedido(evento, pedido);
      return;
    }
    if (pedido.canal !== 'whatsapp' || evento !== 'OrderCreated') return;
    await this.protegido(evento, async () => {
      const ctwa = await this.ctwaVigente(pedido.identificadorExterno);
      if (!ctwa) return;
      await this.enviarUnaVez({
        evento,
        referenciaId: pedido.pedidoId,
        ctwaClid: ctwa,
        valor: pedido.total,
      });
    });
  }

  /**
   * Venta registrada por el equipo. Se liga a la conversación por teléfono
   * (el POS guarda 10 dígitos locales; el wa_id de WhatsApp trae el 57).
   * Si ese cliente no llegó por un anuncio en los últimos 7 días, no hay
   * nada que enviar y devuelve false (la caja manda entonces su propio
   * Purchase con el teléfono cifrado).
   */
  async notificarCompra(compra: {
    telefono: string | null | undefined;
    pedidoId: string;
    total: number;
  }): Promise<boolean> {
    const waId = waIdColombia(compra.telefono);
    if (!waId) return false;
    let llegoPorAnuncio = false;
    await this.protegido('Purchase', async () => {
      const ctwa = await this.ctwaVigente(waId);
      if (!ctwa) return;
      llegoPorAnuncio = true;
      await this.enviarUnaVez({
        evento: 'Purchase',
        referenciaId: compra.pedidoId,
        ctwaClid: ctwa,
        valor: compra.total,
      });
    });
    return llegoPorAnuncio;
  }

  /**
   * Fire-and-forget para los flujos que no deben esperar a Meta (derivar,
   * mostrar el menú, armar el carrito): mismo patrón que MailService. Las
   * versiones async de arriba quedan para los tests y para quien sí
   * necesite esperar.
   */
  avisarLead(canal: string, identificadorExterno: string): void {
    this.avisarConversacion('LeadSubmitted', canal, identificadorExterno);
  }

  avisarConversacion(
    evento: EventoConversacion,
    canal: string,
    identificadorExterno: string,
  ): void {
    this.notificarConversacion(evento, canal, identificadorExterno).catch(
      (err) =>
        this.logger.error(`${evento} no enviado: ${(err as Error).message}`),
    );
  }

  avisarPedido(evento: EventoPedido, pedido: PedidoDelChat): void {
    this.notificarPedido(evento, pedido).catch((err) =>
      this.logger.error(
        `${evento} del pedido ${pedido.pedidoId} no enviado: ${(err as Error).message}`,
      ),
    );
  }

  /** El `ctwa_clid` de la conversación si sigue dentro de la ventana de 7 días. */
  private async ctwaVigente(waId: string): Promise<string | null> {
    const ctwa = await this.origenes.obtenerCtwa('whatsapp', waId);
    return ctwa && ctwaVigente(ctwa.capturadoEn, new Date())
      ? ctwa.ctwaClid
      : null;
  }

  private async protegido(
    evento: EventoWhatsapp,
    accion: () => Promise<void>,
  ): Promise<void> {
    if (!this.token || !this.datasetId || !this.wabaId) return;
    try {
      await accion();
    } catch (err) {
      this.logger.error(
        `No se pudo enviar ${evento} a la API de conversiones: ${(err as Error).message}`,
      );
    }
  }

  private async enviarUnaVez(e: EventoParaEnviar): Promise<void> {
    const enviado = await enviarEventoUnaVez(
      this.supabase.getClient(),
      { evento: e.evento, referenciaId: e.referenciaId },
      () => this.enviar(e),
    );
    if (enviado) {
      this.logger.log(
        `Evento ${e.evento} enviado a Meta — referencia=${e.referenciaId}`,
      );
    }
  }

  private async enviar(e: EventoParaEnviar): Promise<void> {
    await postearEventoMeta(
      {
        version: this.version,
        datasetId: this.datasetId ?? '',
        token: this.token ?? '',
      },
      payloadEventoWhatsapp({
        evento: e.evento,
        wabaId: this.wabaId ?? '',
        ctwaClid: e.ctwaClid,
        ahora: new Date(),
        valor: e.valor,
      }),
    );
  }
}

/**
 * El POS guarda el teléfono local de 10 dígitos (3157861208); el wa_id de
 * WhatsApp es el número con indicativo de país (573157861208). Colombia
 * únicamente — es el único mercado del negocio.
 */
export function waIdColombia(
  telefono: string | null | undefined,
): string | null {
  const digitos = (telefono ?? '').replace(/\D/g, '');
  if (digitos.length < DIGITOS_TELEFONO_COLOMBIA) return null;
  return `57${digitos.slice(-DIGITOS_TELEFONO_COLOMBIA)}`;
}
