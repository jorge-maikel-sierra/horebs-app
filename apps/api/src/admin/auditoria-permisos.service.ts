import { Injectable, Logger } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { errorDeBase } from '../common/error-de-base';

const LIMITE_AUDITORIA = 100;

export interface QuienActua {
  id: string;
  email: string;
}

export interface RegistroAuditoriaDto {
  id: number;
  actor_email: string | null;
  objetivo_email: string | null;
  accion: string;
  detalle: Record<string, unknown>;
  created_at: string;
}

/** Quién dio, cambió o quitó un acceso, a quién y cuándo. Solo lo lee el admin. */
@Injectable()
export class AuditoriaPermisosService {
  private readonly logger = new Logger(AuditoriaPermisosService.name);

  constructor(private readonly supabase: SupabaseService) {}

  /** Un fallo al anotar no deshace el cambio ya hecho: se deja en el log. */
  async registrar(
    actor: QuienActua,
    accion: string,
    objetivo: { id: string; email: string },
    detalle: Record<string, unknown> = {},
  ): Promise<void> {
    const { error } = await this.supabase
      .getClient()
      .from('auditoria_permisos')
      .insert({
        actor_id: actor.id,
        actor_email: actor.email,
        objetivo_id: objetivo.id,
        objetivo_email: objetivo.email,
        accion,
        detalle,
      });
    if (error)
      this.logger.error(`No se pudo anotar ${accion}: ${error.message}`);
  }

  async listar(): Promise<RegistroAuditoriaDto[]> {
    const { data, error } = await this.supabase
      .getClient()
      .from('auditoria_permisos')
      .select('id, actor_email, objetivo_email, accion, detalle, created_at')
      .order('created_at', { ascending: false })
      .limit(LIMITE_AUDITORIA)
      .returns<RegistroAuditoriaDto[]>();
    if (error) throw errorDeBase(error);
    return data ?? [];
  }
}
