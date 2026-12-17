import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { obtenerCapacidades, partirTextoPorBytes } from './capacidades-canal';
import type { CanalMensajeria } from './conversaciones.service';
import {
  TEXTO_SIN_CATALOGO,
  interactivoBotones,
  interactivoCatalogo,
  interactivoLista,
  interactivoListaProductos,
  interactivoTarjetaProducto,
  normalizarNegritaWhatsapp,
  recortarListaProductos,
  textoTarjetasProductos,
  type BotonRespuesta,
  type Interactivo,
  type ListaProductos,
  type TarjetaProducto,
} from './mensajes-interactivos';
import {
  armarGenericTemplateSocial,
  armarQuickRepliesSocial,
  armarSenderActionSocial,
  armarTextoSocial,
  elementosDeTarjetas,
  esErrorBusinessAi,
} from './mensajes-meta-social';
import { descargarMediaUrlDirecta, descargarMediaWhatsapp } from './meta-media';
import { ErrorGraphPermanente, errorDeGraph } from './graph-errores';
import { destinatarioWhatsapp } from './id-whatsapp';
import { enviarPerfilMeta } from './perfil-meta';

const REINTENTOS = 2;
const ESPERA_PRIMER_REINTENTO_MS = 500;
const ESPERA_SEGUNDO_REINTENTO_MS = 1500;
const BACKOFF_MS = [ESPERA_PRIMER_REINTENTO_MS, ESPERA_SEGUNDO_REINTENTO_MS];

/** Con enlace, se pide la vista previa para que el cliente la vea. */
function cuerpoTextoWhatsapp(body: string): Record<string, unknown> {
  return /https?:\/\//.test(body) ? { body, preview_url: true } : { body };
}

/** El wamid que devuelve Meta; null si la respuesta no lo trae. */
async function idDeMensaje(res: Response): Promise<string | null> {
  try {
    const datos = (await res.json()) as { messages?: { id?: string }[] };
    return datos?.messages?.[0]?.id ?? null;
  } catch {
    return null;
  }
}

@Injectable()
export class MetaGraphService {
  private readonly logger = new Logger(MetaGraphService.name);
  private readonly version: string;
  private readonly whatsappToken?: string;
  private readonly whatsappPhoneNumberId?: string;
  private readonly pageToken?: string;
  private readonly pageId?: string;
  private readonly instagramAccountId?: string;
  private readonly whatsappCatalogId?: string;

  constructor(private readonly config: ConfigService) {
    this.version = this.config.get<string>('META_GRAPH_API_VERSION') ?? 'v21.0';
    this.whatsappToken = this.config.get<string>('WHATSAPP_ACCESS_TOKEN');
    this.whatsappPhoneNumberId = this.config.get<string>(
      'WHATSAPP_PHONE_NUMBER_ID',
    );
    this.whatsappCatalogId = this.config.get<string>('WHATSAPP_CATALOG_ID');
    this.pageToken = this.config.get<string>('MESSENGER_PAGE_ACCESS_TOKEN');
    this.pageId = this.config.get<string>('MESSENGER_PAGE_ID');
    this.instagramAccountId = this.config.get<string>('INSTAGRAM_ACCOUNT_ID');

    if (!this.whatsappToken || !this.whatsappPhoneNumberId) {
      this.logger.warn(
        'WHATSAPP_ACCESS_TOKEN o WHATSAPP_PHONE_NUMBER_ID no configuradas — WhatsApp no puede enviar mensajes.',
      );
    }
    if (!this.pageToken || !this.pageId) {
      this.logger.warn(
        'MESSENGER_PAGE_ACCESS_TOKEN o MESSENGER_PAGE_ID no configuradas — Messenger e Instagram no pueden enviar mensajes.',
      );
    }
  }

  marcarLeidoEscribiendo(
    canal: CanalMensajeria,
    destinatarioId: string,
    mensajeId?: string,
  ): void {
    if (canal === 'whatsapp') {
      if (!mensajeId || !this.whatsappToken || !this.whatsappPhoneNumberId)
        return;
      this.postWhatsapp({
        status: 'read',
        message_id: mensajeId,
        typing_indicator: { type: 'text' },
      }).catch((err: Error) =>
        this.logger.warn(
          `No se pudo marcar leído/escribiendo ${mensajeId}: ${err.message}`,
        ),
      );
      return;
    }
    if (!this.pageToken || !this.pageId) return;
    this.postSocial(armarSenderActionSocial(destinatarioId, 'mark_seen')).catch(
      () => undefined,
    );
    this.postSocial(armarSenderActionSocial(destinatarioId, 'typing_on')).catch(
      () => undefined,
    );
  }

  /**
   * Plantilla aprobada de WhatsApp (sirve fuera de la ventana de 24 h).
   * Devuelve el id del mensaje (wamid): con él se leen los estados de entrega.
   */
  async enviarPlantilla(
    destinatarioId: string,
    cuerpo: Record<string, unknown>,
  ): Promise<string | null> {
    let mensajeId: string | null = null;
    await this.conReintentos(async () => {
      mensajeId = await this.postWhatsapp({
        ...destinatarioWhatsapp(destinatarioId),
        ...cuerpo,
      });
    });
    return mensajeId;
  }

  async enviarBotones(
    canal: CanalMensajeria,
    destinatarioId: string,
    cuerpo: string,
    botones: BotonRespuesta[],
  ): Promise<void> {
    if (canal === 'whatsapp') {
      await this.enviarInteractivo(
        destinatarioId,
        interactivoBotones(cuerpo, botones),
      );
      return;
    }
    await this.conReintentos(() =>
      this.postSocial(armarQuickRepliesSocial(destinatarioId, cuerpo, botones)),
    );
  }

  async enviarLista(
    canal: CanalMensajeria,
    destinatarioId: string,
    datos: { cuerpo: string; boton: string; filas: BotonRespuesta[] },
  ): Promise<void> {
    if (canal === 'whatsapp') {
      await this.enviarInteractivo(destinatarioId, interactivoLista(datos));
      return;
    }
    await this.conReintentos(() =>
      this.postSocial(
        armarQuickRepliesSocial(destinatarioId, datos.cuerpo, datos.filas),
      ),
    );
  }

  descargarMedia(
    mediaId: string,
    maxBytes?: number,
  ): Promise<{ datos: Buffer; mime: string }> {
    if (mediaId.startsWith('http://') || mediaId.startsWith('https://')) {
      return descargarMediaUrlDirecta(mediaId, maxBytes);
    }
    if (!this.whatsappToken) {
      throw new ServiceUnavailableException('WhatsApp no está configurado.');
    }
    return descargarMediaWhatsapp(
      this.version,
      this.whatsappToken,
      mediaId,
      maxBytes,
    );
  }

  /**
   * Respuesta privada a un comentario de Facebook o Instagram: va al mismo
   * endpoint de mensajes de la página, con el comentario como destinatario.
   */
  async enviarRespuestaPrivada(
    comentarioId: string,
    texto: string,
  ): Promise<void> {
    await this.conReintentos(() =>
      this.postSocial({
        recipient: { comment_id: comentarioId },
        message: { text: texto },
      }),
    );
  }

  async enviarMensajeSesion(
    canal: CanalMensajeria,
    destinatarioId: string,
    texto: string,
  ): Promise<void> {
    if (canal === 'whatsapp') {
      const textoNormalizado = normalizarNegritaWhatsapp(texto);
      await this.conReintentos(() =>
        this.postWhatsapp({
          ...destinatarioWhatsapp(destinatarioId),
          type: 'text',
          text: cuerpoTextoWhatsapp(textoNormalizado),
        }),
      );
      return;
    }
    const capacidades = obtenerCapacidades(canal);
    const partes = partirTextoPorBytes(texto, capacidades.maxBytesTexto);
    for (const parte of partes) {
      await this.conReintentos(() =>
        this.postSocial(armarTextoSocial(destinatarioId, parte)),
      );
    }
  }

  /** Un cuerpo ya armado (foto o PDF del equipo), con los reintentos de siempre. */
  enviarCuerpo(
    canal: CanalMensajeria,
    cuerpo: Record<string, unknown>,
  ): Promise<void> {
    return this.conReintentos(() =>
      canal === 'whatsapp'
        ? this.postWhatsapp(cuerpo)
        : this.postSocial(cuerpo),
    );
  }

  /**
   * El catálogo nativo de WhatsApp. Nunca se manda el enlace del sitio: la
   * venta se cierra en el mismo chat (decisión del dueño, 3 dic 2026). Si Meta
   * lo rechaza, se invita a pedir por escrito.
   */
  async enviarCatalogo(
    canal: CanalMensajeria,
    destinatarioId: string,
    miniaturaRetailerId?: string,
  ): Promise<'catalogo' | 'texto'> {
    if (canal === 'whatsapp' && this.whatsappCatalogId) {
      try {
        await this.enviarInteractivo(
          destinatarioId,
          interactivoCatalogo(miniaturaRetailerId),
        );
        return 'catalogo';
      } catch (err) {
        this.logger.warn(
          `catalog_message rechazado: ${(err as Error).message}`,
        );
      }
    }
    await this.enviarMensajeSesion(canal, destinatarioId, TEXTO_SIN_CATALOGO);
    return 'texto';
  }

  async enviarListaProductos(
    canal: CanalMensajeria,
    destinatarioId: string,
    lista: ListaProductos,
    tarjetasFallback: TarjetaProducto[],
  ): Promise<'lista' | 'tarjetas'> {
    const recortada = recortarListaProductos(lista);
    const catalogId = this.whatsappCatalogId;
    if (canal === 'whatsapp' && catalogId && recortada.secciones.length > 0) {
      try {
        await this.enviarInteractivo(
          destinatarioId,
          interactivoListaProductos(recortada, catalogId),
        );
        return 'lista';
      } catch (err) {
        this.logger.warn(
          `product_list rechazado, se mandan tarjetas: ${(err as Error).message}`,
        );
      }
    }
    await this.enviarTarjetasProductos(canal, destinatarioId, tarjetasFallback);
    return 'tarjetas';
  }

  async enviarTarjetasProductos(
    canal: CanalMensajeria,
    destinatarioId: string,
    productos: TarjetaProducto[],
  ): Promise<void> {
    if (canal === 'whatsapp') {
      for (const producto of productos) {
        await this.enviarInteractivo(
          destinatarioId,
          interactivoTarjetaProducto(producto),
        );
      }
      return;
    }
    if (canal === 'instagram') {
      await this.enviarMensajeSesion(
        canal,
        destinatarioId,
        textoTarjetasProductos(productos),
      );
    }
    await this.conReintentos(() =>
      this.postSocial(
        armarGenericTemplateSocial(
          destinatarioId,
          elementosDeTarjetas(productos),
        ),
      ),
    );
  }

  async configurarPerfil(canal: 'messenger' | 'instagram'): Promise<void> {
    if (!this.pageToken) {
      throw new ServiceUnavailableException(
        'MESSENGER_PAGE_ACCESS_TOKEN no configurada.',
      );
    }
    await enviarPerfilMeta(this.version, this.pageToken, canal);
    this.logger.log(`Perfil de ${canal} configurado exitosamente en Meta.`);
  }

  enviarInteractivo(
    destinatarioId: string,
    interactive: Interactivo,
  ): Promise<void> {
    return this.conReintentos(() =>
      this.postWhatsapp({
        ...destinatarioWhatsapp(destinatarioId),
        type: 'interactive',
        interactive,
      }),
    );
  }

  /** Devuelve el wamid del mensaje enviado, si Meta lo manda. */
  private async postWhatsapp(
    cuerpo: Record<string, unknown>,
  ): Promise<string | null> {
    if (!this.whatsappToken || !this.whatsappPhoneNumberId) {
      throw new ServiceUnavailableException('WhatsApp no está configurado.');
    }
    const res = await fetch(
      `https://graph.facebook.com/${this.version}/${this.whatsappPhoneNumberId}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.whatsappToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ messaging_product: 'whatsapp', ...cuerpo }),
      },
    );
    if (!res.ok) {
      const detalle = await res.text().catch(() => '');
      throw errorDeGraph(
        res.status,
        `WhatsApp Graph API respondió ${res.status}: ${detalle}`,
      );
    }
    return idDeMensaje(res);
  }

  private async postSocial(cuerpo: Record<string, unknown>): Promise<void> {
    if (!this.pageToken || !this.pageId) {
      throw new ServiceUnavailableException(
        'Messenger/Instagram no están configurados.',
      );
    }
    const res = await fetch(
      `https://graph.facebook.com/${this.version}/${this.pageId}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.pageToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(cuerpo),
      },
    );
    if (!res.ok) {
      const textoError = await res.text().catch(() => '');
      let errorJson: unknown;
      try {
        errorJson = JSON.parse(textoError);
      } catch {
        errorJson = null;
      }
      if (esErrorBusinessAi(errorJson)) {
        this.logger.warn(
          `Business AI tomó el control en Messenger/Instagram — no se reintenta: ${textoError}`,
        );
        return;
      }
      throw errorDeGraph(
        res.status,
        `Messenger/Instagram Graph API respondió ${res.status}: ${textoError}`,
      );
    }
  }

  private async conReintentos(accion: () => Promise<unknown>): Promise<void> {
    let ultimoError: unknown;
    for (let intento = 0; intento <= REINTENTOS; intento++) {
      try {
        await accion();
        return;
      } catch (err) {
        ultimoError = err;
        if (err instanceof ErrorGraphPermanente) break;
        if (intento < REINTENTOS) {
          await new Promise((resolve) =>
            // eslint-disable-next-line security/detect-object-injection
            setTimeout(resolve, BACKOFF_MS[intento]),
          );
        }
      }
    }
    this.logger.error(`Falló el envío: ${(ultimoError as Error).message}`);
    throw ultimoError;
  }
}
