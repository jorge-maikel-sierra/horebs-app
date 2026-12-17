import {
  BadRequestException,
  HttpStatus,
  Injectable,
  Logger,
} from '@nestjs/common';
import { sendNotification, WebPushError } from 'web-push';
import { errorDeBase } from '../common/error-de-base';
import type { ConversacionCompleta } from '../mensajeria/conversaciones.tipos';
import { SupabaseService } from '../supabase/supabase.service';
import { ClavesPushService } from './claves-push.service';
import { avisoDeMensaje, esEndpointPush } from './push-reglas';
import type { AvisoPush, ClavesPush, SuscripcionPushInput } from './push.tipos';

const SUJETO_VAPID = 'https://pizzeriahorebs.shop';
// Pasados 10 minutos un mensaje ya no es una urgencia que valga la pena avisar.
const VIGENCIA_SEGUNDOS = 600;
/** Los avisos generales traen chats de clientes: solo para quien los atiende. */
const ROLES_AVISOS_GENERALES = ['admin', 'empleado'];
/** El servicio push responde así cuando el equipo ya no está suscrito. */
const ESTADOS_BAJA = new Set<number>([HttpStatus.NOT_FOUND, HttpStatus.GONE]);

/** Notificaciones push: llegan aunque el panel esté cerrado o la tablet bloqueada. */
@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);

  constructor(
    private readonly supabase: SupabaseService,
    private readonly claves: ClavesPushService,
  ) {}

  async clavePublica(): Promise<{ publica: string }> {
    const { publica } = await this.claves.obtener();
    return { publica };
  }

  async suscribir(
    suscripcion: SuscripcionPushInput,
    usuarioId: string,
  ): Promise<void> {
    if (!esEndpointPush(suscripcion.endpoint)) {
      throw new BadRequestException('Servicio de notificaciones no admitido.');
    }
    const { error } = await this.supabase
      .getClient()
      .from('push_suscripciones')
      .upsert(
        { ...suscripcion, usuario_id: usuarioId },
        { onConflict: 'endpoint' },
      );
    if (error) throw errorDeBase(error);
  }

  async quitar(endpoint: string): Promise<void> {
    const { error } = await this.supabase
      .getClient()
      .from('push_suscripciones')
      .delete()
      .eq('endpoint', endpoint);
    if (error) throw errorDeBase(error);
  }

  /** Fire-and-forget: un aviso que falla nunca demora la respuesta al cliente. */
  avisarMensaje(conversacion: ConversacionCompleta, texto: string): void {
    this.enviarATodos(avisoDeMensaje(conversacion, texto)).catch((err: Error) =>
      this.logger.error(`No se pudo enviar el aviso push: ${err.message}`),
    );
  }

  /** Aviso armado por quien llama (ej. un pedido a medias); fire-and-forget. */
  avisar(aviso: AvisoPush): void {
    this.enviarATodos(aviso).catch((err: Error) =>
      this.logger.error(`No se pudo enviar el aviso push: ${err.message}`),
    );
  }

  private async enviarATodos(aviso: AvisoPush): Promise<void> {
    const { data, error } = await this.supabase
      .getClient()
      .from('push_suscripciones')
      .select('endpoint, p256dh, auth, perfiles_staff!inner(rol)')
      .in('perfiles_staff.rol', ROLES_AVISOS_GENERALES)
      .returns<SuscripcionPushInput[]>();
    if (error) throw errorDeBase(error);
    await this.enviarA(data ?? [], aviso);
  }

  /** Aviso a los equipos de una sola persona. Devuelve a cuántos les llegó. */
  async avisarAUsuario(usuarioId: string, aviso: AvisoPush): Promise<number> {
    const { data, error } = await this.supabase
      .getClient()
      .from('push_suscripciones')
      .select('endpoint, p256dh, auth')
      .eq('usuario_id', usuarioId)
      .returns<SuscripcionPushInput[]>();
    if (error) throw errorDeBase(error);
    return this.enviarA(data ?? [], aviso);
  }

  private async enviarA(
    suscripciones: SuscripcionPushInput[],
    aviso: AvisoPush,
  ): Promise<number> {
    if (suscripciones.length === 0) return 0;
    const claves = await this.claves.obtener();
    const enviados = await Promise.all(
      suscripciones.map((s) => this.enviar(s, aviso, claves)),
    );
    return enviados.filter(Boolean).length;
  }

  private async enviar(
    { endpoint, p256dh, auth }: SuscripcionPushInput,
    aviso: AvisoPush,
    claves: ClavesPush,
  ): Promise<boolean> {
    try {
      await sendNotification(
        { endpoint, keys: { p256dh, auth } },
        JSON.stringify(aviso),
        {
          TTL: VIGENCIA_SEGUNDOS,
          urgency: 'high',
          vapidDetails: {
            subject: SUJETO_VAPID,
            publicKey: claves.publica,
            privateKey: claves.privada,
          },
        },
      );
      return true;
    } catch (err) {
      if (err instanceof WebPushError && ESTADOS_BAJA.has(err.statusCode)) {
        await this.quitar(endpoint);
        return false;
      }
      this.logger.warn(`Aviso push rechazado: ${(err as Error).message}`);
      return false;
    }
  }
}
