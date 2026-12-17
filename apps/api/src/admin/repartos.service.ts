import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { errorDeBase } from '../common/error-de-base';
import { fechaBogota, inicioDiaBogota } from '../common/horario';
import { SupabaseService } from '../supabase/supabase.service';
import { CorreosDomiciliariosService } from './correos-domiciliarios.service';
import { PedidosAdminService } from './pedidos-admin.service';
import {
  mapReparto,
  REPARTO_SELECT,
  siguienteEstado,
  type EstadoReparto,
  type FilaReparto,
  type RepartoDto,
} from './repartos-reglas';

const LIMITE_REPARTOS = 100;

/** Los domicilios de un domiciliario: solo los suyos. */
@Injectable()
export class RepartosService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly domiciliarios: CorreosDomiciliariosService,
    private readonly pedidos: PedidosAdminService,
  ) {}

  /** Los que faltan por entregar y los de hoy, del más viejo al más nuevo. */
  async listar(usuarioId: string): Promise<RepartoDto[]> {
    const domiciliarioId = await this.idDe(usuarioId);
    const hoy = inicioDiaBogota(fechaBogota(new Date()));
    const { data, error } = await this.supabase
      .getClient()
      .from('pedidos')
      .select(REPARTO_SELECT)
      .eq('modalidad', 'domicilio')
      .eq('domiciliario_id', domiciliarioId)
      .or(`estado.not.in.(entregado,cancelado),created_at.gte."${hoy}"`)
      .order('created_at', { ascending: true })
      .limit(LIMITE_REPARTOS)
      .returns<FilaReparto[]>();
    if (error) throw errorDeBase(error);
    return (data ?? []).map(mapReparto);
  }

  async cambiarEstado(
    id: string,
    estado: EstadoReparto,
    usuarioId: string,
  ): Promise<RepartoDto> {
    const pedido = await this.leer(id, await this.idDe(usuarioId));
    // Repetir el mismo paso (doble toque, mala señal) no es un error.
    if (pedido.estado === estado) return mapReparto(pedido);
    if (siguienteEstado(pedido.estado) !== estado) {
      throw new ConflictException(
        'Este domicilio cambió. Revisa cómo está o pregunta en la caja.',
      );
    }
    // No toca el pago: la plata la recibe y la registra la caja.
    await this.pedidos.editarPedido(id, { estado }, usuarioId);
    return mapReparto({ ...pedido, estado });
  }

  private async idDe(usuarioId: string): Promise<string> {
    const domiciliario = await this.domiciliarios.deUsuario(usuarioId);
    if (!domiciliario) {
      throw new ConflictException(
        'Tu correo no está en la lista de domiciliarios. Pide que te agreguen.',
      );
    }
    return domiciliario.id;
  }

  /** Uno ajeno responde igual que uno que no existe. */
  private async leer(id: string, domiciliarioId: string): Promise<FilaReparto> {
    const { data, error } = await this.supabase
      .getClient()
      .from('pedidos')
      .select(REPARTO_SELECT)
      .eq('id', id)
      .eq('modalidad', 'domicilio')
      .eq('domiciliario_id', domiciliarioId)
      .maybeSingle<FilaReparto>();
    if (error) throw errorDeBase(error);
    if (!data) throw new NotFoundException('Domicilio no encontrado.');
    return data;
  }
}
