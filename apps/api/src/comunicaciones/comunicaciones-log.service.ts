import { Injectable, Logger } from '@nestjs/common';
import { errorDeBase } from '../common/error-de-base';
import { SupabaseService } from '../supabase/supabase.service';
import type { EstadoMensajeWhatsapp } from './estados-whatsapp';

/** Registro de cada mensaje saliente y sus estados de entrega (mini CRM). */
@Injectable()
export class ComunicacionesLogService {
  private readonly logger = new Logger(ComunicacionesLogService.name);

  constructor(private readonly supabase: SupabaseService) {}

  /** Fire-and-forget: el webhook de Meta no espera ni falla por este registro. */
  registrarEstadosEnSegundoPlano(estados: EstadoMensajeWhatsapp[]): void {
    if (estados.length === 0) return;
    this.registrarEstados(estados).catch((err: Error) =>
      this.logger.error(
        `No se pudieron guardar los estados de mensajes: ${err.message}`,
      ),
    );
  }

  async registrarEstados(estados: EstadoMensajeWhatsapp[]): Promise<void> {
    const db = this.supabase.getClient();
    // En orden: la función aplica cada estado sin pisar los anteriores.
    for (const e of estados) {
      const { error } = await db.rpc('registrar_estado_comunicacion', {
        p_id_externo: e.idExterno,
        p_telefono: e.telefono,
        p_estado: e.estado,
        p_fecha: e.fecha.toISOString(),
        p_fallo_codigo: e.falloCodigo,
        p_fallo_detalle: e.falloDetalle,
        p_categoria: e.categoria,
        p_facturable: e.facturable,
      });
      if (error) throw errorDeBase(error);
    }
  }
}
