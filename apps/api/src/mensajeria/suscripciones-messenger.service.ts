import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import type { ItemCarritoResuelto } from '../catalog/catalog.service';
import { errorDeBase } from '../common/error-de-base';
import { SupabaseService } from '../supabase/supabase.service';
import { errorDeGraph } from './graph-errores';
import {
  cuerpoMensajeMarketing,
  cuerpoSolicitudSuscripcion,
  fechaDeMeta,
  parsearOptins,
  puedePedirSuscripcion,
  subtituloLoMismo,
  tokenVigente,
  type EstadoSuscripcion,
  type OptinMessenger,
  type PayloadOptins,
} from './marketing-messenger';
import { MetaGraphService } from './meta-graph.service';
import { BOTONES_LO_MISMO_SOCIAL } from './recompra-social';

const CLAVE_ACTIVO = 'messenger_marketing_activo';
const TABLA = 'suscripciones_messenger';
const TITULO_LO_MISMO = '¿Te mando lo mismo de siempre? 🍕';
const LIMITE_TOKENS = 1000;
const MAX_PAGINAS_TOKENS = 50;

interface FilaSuscripcion {
  psid: string;
  estado: EstadoSuscripcion;
  token: string | null;
  token_expira: string | null;
  solicitada_en: string | null;
}

interface TokenDeMeta {
  recipient_id?: string;
  notification_messages_token?: string;
  token_expiry_timestamp?: number | string;
}

interface PaginaTokens {
  data?: TokenDeMeta[];
  paging?: { next?: string };
}

/**
 * Suscripciones a los mensajes de marketing de Messenger: pedirlas tras un
 * pedido, guardar lo que Meta avisa por el webhook y escribirle al suscrito
 * fuera de la ventana de 24 h. Todo arranca apagado
 * (configuracion.messenger_marketing_activo) y el envío además necesita la
 * cuenta publicitaria, la campaña de mensajes y su token: Meta cobra cada
 * mensaje entregado y exige la revisión de la app para el permiso.
 */
@Injectable()
export class SuscripcionesMessengerService {
  private readonly logger = new Logger(SuscripcionesMessengerService.name);
  private readonly version: string;
  private readonly pageToken?: string;
  private readonly pageId?: string;
  private readonly cuentaPublicitaria?: string;
  private readonly campanaId?: string;
  private readonly tokenMarketing?: string;

  constructor(
    config: ConfigService,
    private readonly supabase: SupabaseService,
    private readonly metaGraph: MetaGraphService,
  ) {
    this.version = config.get<string>('META_GRAPH_API_VERSION') ?? 'v21.0';
    this.pageToken = config.get<string>('MESSENGER_PAGE_ACCESS_TOKEN');
    this.pageId = config.get<string>('MESSENGER_PAGE_ID');
    this.cuentaPublicitaria = config
      .get<string>('META_MARKETING_CUENTA_PUBLICITARIA')
      ?.replace(/^act_/, '');
    this.campanaId = config.get<string>('META_MARKETING_CAMPANA_ID');
    this.tokenMarketing = config.get<string>('META_MARKETING_TOKEN');
  }

  /** Fire-and-forget desde el webhook: Meta espera el 200 sin demora. */
  procesarWebhook(payload: PayloadOptins, pageId?: string): void {
    for (const optin of parsearOptins(payload, pageId)) {
      this.guardarOptin(optin).catch((err: Error) =>
        this.logger.error(
          `No se pudo guardar la suscripción de ${optin.psid}: ${err.message}`,
        ),
      );
    }
  }

  async guardarOptin(optin: OptinMessenger): Promise<void> {
    const fila: Record<string, unknown> = {
      psid: optin.psid,
      estado: optin.estado,
      updated_at: new Date().toISOString(),
    };
    if (optin.token) fila.token = optin.token;
    if (optin.expira) fila.token_expira = optin.expira.toISOString();
    const { error } = await this.supabase
      .getClient()
      .from(TABLA)
      .upsert(fila, { onConflict: 'psid' });
    if (error) throw errorDeBase(error);
    this.logger.log(`Suscripción de Messenger ${optin.estado} — ${optin.psid}`);
  }

  /** Fire-and-forget tras confirmar un pedido de Messenger: nunca frena la confirmación. */
  pedirTrasPedido(psid: string): void {
    this.pedirSuscripcion(psid, new Date()).catch((err: Error) =>
      this.logger.warn(
        `No se pudo pedir la suscripción a ${psid}: ${err.message}`,
      ),
    );
  }

  async pedirSuscripcion(psid: string, ahora: Date): Promise<boolean> {
    if (!this.pageToken || !this.pageId || !(await this.activo())) {
      return false;
    }
    const fila = await this.buscar(psid);
    if (!puedePedirSuscripcion(fila, ahora)) return false;
    const { error } = await this.supabase
      .getClient()
      .from(TABLA)
      .upsert(
        {
          psid,
          estado: fila?.estado ?? 'pendiente',
          solicitada_en: ahora.toISOString(),
          updated_at: ahora.toISOString(),
        },
        { onConflict: 'psid' },
      );
    if (error) throw errorDeBase(error);
    await this.post(
      `${this.pageId}/messages`,
      this.pageToken,
      cuerpoSolicitudSuscripcion(psid),
    );
    this.logger.log(`Suscripción de Messenger pedida — ${psid}`);
    return true;
  }

  /**
   * PSID → token de quien se le puede escribir fuera de la ventana. Vacío si
   * el interruptor está apagado o falta la cuenta, la campaña o el token.
   */
  async suscritosParaEnviar(ahora: Date): Promise<Map<string, string>> {
    if (!this.envioConfigurado() || !(await this.activo())) return new Map();
    const { data, error } = await this.supabase
      .getClient()
      .from(TABLA)
      .select('psid, estado, token, token_expira, solicitada_en')
      .eq('estado', 'activa')
      .returns<FilaSuscripcion[]>();
    if (error) throw errorDeBase(error);
    return new Map(
      (data ?? [])
        .filter((f) => tokenVigente(f, ahora))
        .map((f) => [f.psid, f.token as string]),
    );
  }

  /**
   * "¿Lo mismo de siempre?": por la ventana de 24 h si está abierta (gratis)
   * o, con token, como mensaje de marketing.
   */
  async enviarLoMismo(
    destino: { psid: string; token: string | null },
    texto: string,
    items: ItemCarritoResuelto[],
  ): Promise<void> {
    if (!destino.token) {
      await this.metaGraph.enviarBotones(
        'messenger',
        destino.psid,
        texto,
        BOTONES_LO_MISMO_SOCIAL,
      );
      return;
    }
    await this.post(
      `act_${this.cuentaPublicitaria}/messages`,
      this.tokenMarketing as string,
      cuerpoMensajeMarketing({
        campanaId: this.campanaId as string,
        token: destino.token,
        titulo: TITULO_LO_MISMO,
        subtitulo: subtituloLoMismo(items),
        botones: BOTONES_LO_MISMO_SOCIAL,
      }),
    );
    await this.marcarEnvio(destino.psid);
  }

  /**
   * Quien escribe desde un anuncio de clic a Messenger queda suscrito sin
   * tocar ningún botón y no siempre llega un webhook: se traen los tokens de
   * la página una vez al día.
   */
  @Cron('30 9 * * *', {
    name: 'tokens-marketing-messenger',
    timeZone: 'America/Bogota',
  })
  async sincronizar(): Promise<void> {
    try {
      if (!this.envioConfigurado() || !(await this.activo())) return;
      const n = await this.sincronizarTokens();
      this.logger.log(`Tokens de marketing de Messenger sincronizados: ${n}`);
    } catch (err) {
      this.logger.error(
        `Error sincronizando los tokens de marketing: ${(err as Error).message}`,
      );
    }
  }

  async sincronizarTokens(): Promise<number> {
    let url: string | undefined =
      `https://graph.facebook.com/${this.version}/${this.pageId}/notification_message_tokens?limit=${LIMITE_TOKENS}`;
    let total = 0;
    for (let pagina = 0; url && pagina < MAX_PAGINAS_TOKENS; pagina++) {
      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${this.tokenMarketing}` },
      });
      if (!res.ok) {
        throw errorDeGraph(
          res.status,
          `Graph respondió ${res.status}: ${await res.text()}`,
        );
      }
      const cuerpo = (await res.json()) as PaginaTokens;
      for (const t of cuerpo.data ?? []) {
        if (await this.guardarToken(t)) total++;
      }
      url = cuerpo.paging?.next;
    }
    return total;
  }

  private async guardarToken(t: TokenDeMeta): Promise<boolean> {
    if (!t.recipient_id || !t.notification_messages_token) return false;
    const actual = await this.buscar(t.recipient_id);
    // Una baja que llegó por el webhook manda sobre la lista de Meta.
    if (actual?.estado === 'detenida') return false;
    await this.guardarOptin({
      psid: t.recipient_id,
      estado: 'activa',
      token: t.notification_messages_token,
      expira: fechaDeMeta(t.token_expiry_timestamp),
    });
    return true;
  }

  private envioConfigurado(): boolean {
    return Boolean(
      this.pageId &&
      this.cuentaPublicitaria &&
      this.campanaId &&
      this.tokenMarketing,
    );
  }

  private async activo(): Promise<boolean> {
    const { data, error } = await this.supabase
      .getClient()
      .from('configuracion')
      .select('valor')
      .eq('clave', CLAVE_ACTIVO)
      .maybeSingle<{ valor: string | null }>();
    if (error) throw errorDeBase(error);
    return data?.valor?.trim() === 'true';
  }

  private async buscar(psid: string): Promise<FilaSuscripcion | null> {
    const { data, error } = await this.supabase
      .getClient()
      .from(TABLA)
      .select('psid, estado, token, token_expira, solicitada_en')
      .eq('psid', psid)
      .maybeSingle<FilaSuscripcion>();
    if (error) throw errorDeBase(error);
    return data ?? null;
  }

  private async marcarEnvio(psid: string): Promise<void> {
    const { error } = await this.supabase
      .getClient()
      .from(TABLA)
      .update({ ultimo_envio: new Date().toISOString() })
      .eq('psid', psid);
    if (error) throw errorDeBase(error);
  }

  private async post(
    ruta: string,
    token: string,
    cuerpo: Record<string, unknown>,
  ): Promise<void> {
    const res = await fetch(
      `https://graph.facebook.com/${this.version}/${ruta}`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(cuerpo),
      },
    );
    if (!res.ok) {
      const detalle = await res.text().catch(() => '');
      throw errorDeGraph(
        res.status,
        `Graph respondió ${res.status}: ${detalle}`,
      );
    }
  }
}
