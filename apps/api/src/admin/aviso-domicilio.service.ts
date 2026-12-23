import { Injectable, Logger } from '@nestjs/common';
import { errorDeBase } from '../common/error-de-base';
import { idCortoPedido } from '../common/pedido-numero';
import { PushService } from '../push/push.service';
import type { AvisoPush } from '../push/push.tipos';
import { SupabaseService } from '../supabase/supabase.service';
import type { PedidoAdminDto } from './pedidos-admin.tipos';

const RUTA_ENTREGAS = '/admin/repartos';

export function avisoDeReparto(pedido: PedidoAdminDto): AvisoPush {
  return {
    titulo: `Nuevo domicilio #${idCortoPedido(pedido.id)}`,
    cuerpo: pedido.direccion_entrega ?? pedido.cliente.direccion ?? '',
    etiqueta: `reparto-${pedido.id}`,
    url: RUTA_ENTREGAS,
  };
}

/** Cómo se entera el domiciliario de un domicilio: por una notificación en su celular. */
@Injectable()
export class AvisoDomicilioService {
  private readonly logger = new Logger(AvisoDomicilioService.name);

  constructor(
    private readonly supabase: SupabaseService,
    private readonly push: PushService,
  ) {}

  /** Fire-and-forget: un aviso que falla no puede tumbar la asignación. */
  avisar(pedido: PedidoAdminDto, correo: string): void {
    this.porNotificacion(pedido, correo).catch((err: Error) =>
      this.logger.error(
        `No se pudo notificar el domicilio ${pedido.id}: ${err.message}`,
      ),
    );
  }

  private async porNotificacion(
    pedido: PedidoAdminDto,
    correo: string,
  ): Promise<boolean> {
    const { data, error } = await this.supabase
      .getClient()
      .from('perfiles_staff')
      .select('id')
      .eq('email', correo)
      .eq('rol', 'domiciliario')
      .maybeSingle<{ id: string }>();
    if (error) throw errorDeBase(error);
    if (!data) return false;
    return (
      (await this.push.avisarAUsuario(data.id, avisoDeReparto(pedido))) > 0
    );
  }
}
