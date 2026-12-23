import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { errorDeBase } from '../common/error-de-base';
import { SupabaseService } from '../supabase/supabase.service';
import { AvisoDomicilioService } from './aviso-domicilio.service';
import { CorreosDomiciliariosService } from './correos-domiciliarios.service';
import { mapPedido } from './pedido-admin.mapper';
import {
  PEDIDO_ADMIN_SELECT,
  type FilaPedidoAdmin,
  type PedidoAdminDto,
} from './pedidos-admin.tipos';

/**
 * Asignar un domiciliario a un domicilio. El aviso con el pedido sale solo
 * aquí, a ese domiciliario, y no al registrar la venta (decisión del dueño,
 * 11 dic 2026): quien factura decide a quién se lo manda.
 */
@Injectable()
export class AsignacionDomiciliarioService {
  private readonly logger = new Logger(AsignacionDomiciliarioService.name);

  constructor(
    private readonly supabase: SupabaseService,
    private readonly correos: CorreosDomiciliariosService,
    private readonly aviso: AvisoDomicilioService,
  ) {}

  /**
   * Regla del dueño (11 dic 2026): si ese día hay un solo domiciliario activo,
   * todos los domicilios son para él y se asignan solos; con dos o más, quien
   * atiende la caja los asigna a mano. Fire-and-forget: no puede tumbar el
   * pedido, y uno ya asignado no se toca.
   */
  asignarSiHayUno(pedidoId: string): void {
    this.asignarAlUnico(pedidoId).catch((err) => {
      this.logger.error(
        `No se pudo asignar solo el domicilio ${pedidoId}: ${(err as Error).message}`,
      );
    });
  }

  private async asignarAlUnico(pedidoId: string): Promise<void> {
    const activos = (await this.correos.listar()).filter((c) => c.activo);
    if (activos.length !== 1) return;
    const pedido = await this.leer(pedidoId);
    if (pedido.modalidad !== 'domicilio' || pedido.domiciliario) return;
    await this.asignar(pedidoId, activos[0].id);
  }

  async asignar(
    pedidoId: string,
    domiciliarioId: string | null,
  ): Promise<PedidoAdminDto> {
    const actual = await this.leer(pedidoId);
    if (actual.modalidad !== 'domicilio') {
      throw new BadRequestException('Solo un domicilio lleva domiciliario.');
    }
    if (domiciliarioId === null) {
      return this.guardar(pedidoId, null, null);
    }
    const domiciliario = await this.correos.obtener(domiciliarioId);
    if (!domiciliario.activo) {
      throw new ConflictException('Ese domiciliario está deshabilitado.');
    }
    const nombre = domiciliario.nombre ?? domiciliario.correo;
    const pedido = await this.guardar(pedidoId, domiciliarioId, nombre);
    if (actual.domiciliario_id !== domiciliarioId) {
      this.aviso.avisar(pedido, domiciliario.correo);
    }
    return pedido;
  }

  private async leer(
    id: string,
  ): Promise<FilaPedidoAdmin & { domiciliario_id?: string | null }> {
    const { data, error } = await this.supabase
      .getClient()
      .from('pedidos')
      .select(`domiciliario_id, ${PEDIDO_ADMIN_SELECT}`)
      .eq('id', id)
      .maybeSingle<FilaPedidoAdmin & { domiciliario_id?: string | null }>();
    if (error) throw errorDeBase(error);
    if (!data) throw new NotFoundException('Pedido no encontrado.');
    return data;
  }

  private async guardar(
    id: string,
    domiciliarioId: string | null,
    nombre: string | null,
  ): Promise<PedidoAdminDto> {
    const { data, error } = await this.supabase
      .getClient()
      .from('pedidos')
      .update({ domiciliario: nombre, domiciliario_id: domiciliarioId })
      .eq('id', id)
      .select(PEDIDO_ADMIN_SELECT)
      .single<FilaPedidoAdmin>();
    if (error) throw errorDeBase(error);
    return mapPedido(data);
  }
}
