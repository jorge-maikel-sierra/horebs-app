import { Injectable } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { errorDeBase } from '../common/error-de-base';
import type { CambioDeCampo } from './historial-pedidos';

const LIMITE_HISTORIAL = 100;

interface FilaHistorial {
  id: number;
  usuario_id: string | null;
  accion: string;
  cambios: Record<string, CambioDeCampo>;
  created_at: string;
}

export interface RegistroHistorialDto {
  id: number;
  /** null: lo hizo el sistema. */
  usuario_email: string | null;
  usuario_rol: string | null;
  accion: string;
  cambios: Record<string, CambioDeCampo>;
  created_at: string;
}

/** Quién cambió un pedido en el panel, qué y cuándo. */
@Injectable()
export class HistorialPedidosService {
  constructor(private readonly supabase: SupabaseService) {}

  async listar(pedidoId: string): Promise<RegistroHistorialDto[]> {
    const client = this.supabase.getClient();
    const { data, error } = await client
      .from('pedidos_historial')
      .select('id, usuario_id, accion, cambios, created_at')
      .eq('pedido_id', pedidoId)
      .order('created_at', { ascending: false })
      .limit(LIMITE_HISTORIAL)
      .returns<FilaHistorial[]>();
    if (error) throw errorDeBase(error);
    const filas = data ?? [];

    const ids = [...new Set(filas.flatMap((f) => f.usuario_id ?? []))];
    const perfiles = new Map<string, { email: string; rol: string }>();
    if (ids.length > 0) {
      const { data: staff, error: errorStaff } = await client
        .from('perfiles_staff')
        .select('id, email, rol')
        .in('id', ids)
        .returns<{ id: string; email: string; rol: string }[]>();
      if (errorStaff) throw errorDeBase(errorStaff);
      for (const p of staff ?? []) perfiles.set(p.id, p);
    }

    return filas.map((f) => {
      const perfil = f.usuario_id ? perfiles.get(f.usuario_id) : undefined;
      return {
        id: f.id,
        usuario_email: perfil?.email ?? null,
        usuario_rol: perfil?.rol ?? null,
        accion: f.accion,
        cambios: f.cambios,
        created_at: f.created_at,
      };
    });
  }
}
