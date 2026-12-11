import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { errorDeBase } from '../common/error-de-base';

export interface MesaDto {
  id: string;
  nombre: string;
  capacidad: number;
  /** Pedido abierto de la mesa (sin entregar o sin cobrar), si lo hay. */
  ocupacion: {
    pedido_id: string;
    total: number;
    created_at: string;
  } | null;
}

interface FilaMesa {
  id: string;
  nombre: string;
  capacidad: number;
}

interface FilaOcupacion {
  id: string;
  mesa: string | null;
  total: number;
  created_at: string;
}

/** Plano del salón: las mesas y cuáles tienen un pedido abierto. */
@Injectable()
export class MesasAdminService {
  constructor(private readonly supabase: SupabaseService) {}

  async listar(): Promise<MesaDto[]> {
    const client = this.supabase.getClient();
    const [mesas, abiertos] = await Promise.all([
      client
        .from('mesas')
        .select('id, nombre, capacidad')
        .eq('activa', true)
        .order('nombre', { ascending: true })
        .returns<FilaMesa[]>(),
      client
        .from('pedidos')
        .select('id, mesa, total, created_at')
        .not('mesa', 'is', null)
        .not('estado', 'in', '(entregado,cancelado)')
        .returns<FilaOcupacion[]>(),
    ]);
    if (mesas.error) throw errorDeBase(mesas.error);
    if (abiertos.error) throw errorDeBase(abiertos.error);
    const porMesa = new Map(
      (abiertos.data ?? []).map((p) => [p.mesa, p] as const),
    );
    return (mesas.data ?? []).map((m) => {
      const p = porMesa.get(m.nombre);
      return {
        ...m,
        ocupacion: p
          ? { pedido_id: p.id, total: p.total, created_at: p.created_at }
          : null,
      };
    });
  }

  async crear(nombre: string, capacidad: number): Promise<MesaDto> {
    const { data, error } = await this.supabase
      .getClient()
      .from('mesas')
      .insert({ nombre: nombre.trim(), capacidad })
      .select('id, nombre, capacidad')
      .single<FilaMesa>();
    if (error) {
      if (error.code === '23505') {
        throw new ConflictException('Ya existe una mesa con ese nombre.');
      }
      throw errorDeBase(error);
    }
    return { ...data, ocupacion: null };
  }

  async quitar(id: string): Promise<void> {
    const { data, error } = await this.supabase
      .getClient()
      .from('mesas')
      .update({ activa: false })
      .eq('id', id)
      .select('id')
      .maybeSingle<{ id: string }>();
    if (error) throw errorDeBase(error);
    if (!data) throw new NotFoundException('Mesa no encontrada.');
  }
}
