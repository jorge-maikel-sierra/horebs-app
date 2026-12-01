import { Injectable } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { errorDeBase } from '../common/error-de-base';
import {
  COCINA_SELECT,
  ESTADOS_COCINA,
  LIMITE_PEDIDOS_COCINA,
  mapPedidoCocina,
  type FilaPedidoCocina,
  type PedidoCocinaDto,
} from './cocina';

/** Pantalla de cocina: lo que hay que preparar, del más viejo al más nuevo. */
@Injectable()
export class CocinaAdminService {
  constructor(private readonly supabase: SupabaseService) {}

  async listarPedidos(): Promise<PedidoCocinaDto[]> {
    const { data, error } = await this.supabase
      .getClient()
      .from('pedidos')
      .select(COCINA_SELECT)
      .in('estado', [...ESTADOS_COCINA])
      .order('created_at', { ascending: true })
      .limit(LIMITE_PEDIDOS_COCINA)
      .returns<FilaPedidoCocina[]>();

    if (error) throw errorDeBase(error);
    return (data ?? []).map((p) => mapPedidoCocina(p));
  }
}
