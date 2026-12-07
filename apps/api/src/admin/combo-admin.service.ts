import { Injectable, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { errorDeBase } from '../common/error-de-base';

/** El combo del mes y si se está vendiendo. */
export interface ComboDto {
  id: string;
  nombre: string;
  activo: boolean;
}

/**
 * Pausar el combo cuando la cocina no da abasto (el 6 dic 2026 se pausó a
 * mano y el bot lo seguía ofreciendo). Pausado = `productos.activo` en false:
 * deja de salir en la web y en el bot, que dejan de ofrecerlo.
 */
@Injectable()
export class ComboAdminService {
  constructor(private readonly supabase: SupabaseService) {}

  async obtener(): Promise<ComboDto> {
    const { data, error } = await this.supabase
      .getClient()
      .from('productos')
      .select('id, nombre, activo')
      .ilike('nombre', 'combo%')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle<ComboDto>();
    if (error) throw errorDeBase(error);
    if (!data) throw new NotFoundException('No hay combo en el catálogo.');
    return data;
  }

  async cambiarActivo(activo: boolean): Promise<ComboDto> {
    const combo = await this.obtener();
    const { data, error } = await this.supabase
      .getClient()
      .from('productos')
      .update({ activo })
      .eq('id', combo.id)
      .select('id, nombre, activo')
      .single<ComboDto>();
    if (error) throw errorDeBase(error);
    return data;
  }
}
