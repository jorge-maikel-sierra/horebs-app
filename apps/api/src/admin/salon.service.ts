import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { errorDeBase } from '../common/error-de-base';
import { fechaBogota, inicioDiaBogota } from '../common/horario';
import { SupabaseService } from '../supabase/supabase.service';
import { PedidosAdminService } from './pedidos-admin.service';
import {
  mapPedidoSalon,
  PEDIDO_SALON_SELECT,
  puedeCancelar,
  ventaDeSalon,
  type CrearPedidoSalonInput,
  type FilaPedidoSalon,
  type PedidoSalonDto,
} from './salon-reglas';
import { VentasService } from './ventas.service';

const LIMITE_PEDIDOS = 200;

/** Los pedidos de las mesas, tal como los trabaja un mesero. */
@Injectable()
export class SalonService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly ventas: VentasService,
    private readonly pedidos: PedidosAdminService,
  ) {}

  /** Los de hoy y cualquiera que siga sin cobrar, del más nuevo al más viejo. */
  async listar(usuarioId: string): Promise<PedidoSalonDto[]> {
    const hoy = inicioDiaBogota(fechaBogota(new Date()));
    const { data, error } = await this.supabase
      .getClient()
      .from('pedidos')
      .select(PEDIDO_SALON_SELECT)
      .eq('canal', 'pos')
      .not('mesa', 'is', null)
      .neq('estado', 'cancelado')
      .or(`created_at.gte."${hoy}",pago_estado.eq.pendiente`)
      .order('created_at', { ascending: false })
      .limit(LIMITE_PEDIDOS)
      .returns<FilaPedidoSalon[]>();
    if (error) throw errorDeBase(error);
    return (data ?? []).map((p) => mapPedidoSalon(p, usuarioId));
  }

  async crear(
    input: CrearPedidoSalonInput,
    usuarioId: string,
  ): Promise<PedidoSalonDto> {
    const venta = ventaDeSalon(input);
    await this.exigirMesa(input.mesa.trim());
    await this.exigirCajaAbierta();
    const { id } = await this.ventas.crearVenta(venta, usuarioId);
    return mapPedidoSalon(await this.leer(id), usuarioId);
  }

  async cancelar(id: string, usuarioId: string): Promise<PedidoSalonDto> {
    const pedido = await this.leer(id);
    if (!puedeCancelar(pedido, usuarioId)) {
      throw new ConflictException(
        'Este pedido ya no se puede cancelar desde aquí. Pídeselo a la caja.',
      );
    }
    await this.pedidos.editarPedido(id, { estado: 'cancelado' }, usuarioId);
    return mapPedidoSalon({ ...pedido, estado: 'cancelado' }, usuarioId);
  }

  private async leer(id: string): Promise<FilaPedidoSalon> {
    const { data, error } = await this.supabase
      .getClient()
      .from('pedidos')
      .select(PEDIDO_SALON_SELECT)
      .eq('id', id)
      .eq('canal', 'pos')
      .not('mesa', 'is', null)
      .maybeSingle<FilaPedidoSalon>();
    if (error) throw errorDeBase(error);
    if (!data) throw new NotFoundException('Pedido no encontrado.');
    return data;
  }

  private async exigirMesa(nombre: string): Promise<void> {
    const { data, error } = await this.supabase
      .getClient()
      .from('mesas')
      .select('id')
      .eq('nombre', nombre)
      .eq('activa', true)
      .maybeSingle<{ id: string }>();
    if (error) throw errorDeBase(error);
    if (!data) throw new BadRequestException('Esa mesa no existe.');
  }

  /**
   * El cierre solo suma los pedidos creados después de abrir la caja: uno
   * tomado antes se cobraría sin aparecer en ningún turno.
   */
  private async exigirCajaAbierta(): Promise<void> {
    const { data, error } = await this.supabase
      .getClient()
      .from('turnos')
      .select('id')
      .eq('estado', 'abierto')
      .maybeSingle<{ id: string }>();
    if (error) throw errorDeBase(error);
    if (!data) {
      throw new ConflictException(
        'La caja está cerrada. Pide que la abran para tomar pedidos.',
      );
    }
  }
}
