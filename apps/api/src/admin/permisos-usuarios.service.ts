import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { errorDeBase } from '../common/error-de-base';
import type { Rol } from '../auth/roles.decorator';
import { AuditoriaPermisosService } from './auditoria-permisos.service';
import type { QuienActua } from './auditoria-permisos.service';

export type AjustesDePermisos = Record<string, boolean>;

interface PerfilBasico {
  id: string;
  email: string;
  rol: Rol;
  activo: boolean;
}

/** Suspender a alguien y darle o quitarle áreas sueltas, siempre con rastro. */
@Injectable()
export class PermisosUsuariosService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly auditoria: AuditoriaPermisosService,
  ) {}

  /** Los ajustes de una persona: `{ inventario: true, clientes: false }`. */
  async deUsuario(usuarioId: string): Promise<AjustesDePermisos> {
    const { data, error } = await this.supabase
      .getClient()
      .from('permisos_usuario')
      .select('area, acceso')
      .eq('usuario_id', usuarioId)
      .returns<{ area: string; acceso: boolean }[]>();
    if (error) throw errorDeBase(error);
    return Object.fromEntries((data ?? []).map((f) => [f.area, f.acceso]));
  }

  async deTodos(): Promise<Map<string, AjustesDePermisos>> {
    const { data, error } = await this.supabase
      .getClient()
      .from('permisos_usuario')
      .select('usuario_id, area, acceso')
      .returns<{ usuario_id: string; area: string; acceso: boolean }[]>();
    if (error) throw errorDeBase(error);
    const porUsuario = new Map<string, AjustesDePermisos>();
    for (const f of data ?? []) {
      const ajustes = porUsuario.get(f.usuario_id) ?? {};
      ajustes[f.area] = f.acceso;
      porUsuario.set(f.usuario_id, ajustes);
    }
    return porUsuario;
  }

  /** `acceso` true/false fija el ajuste; null lo borra y vuelve a lo que da el rol. */
  async fijar(
    actor: QuienActua,
    usuarioId: string,
    area: string,
    acceso: boolean | null,
  ): Promise<AjustesDePermisos> {
    const objetivo = await this.perfil(usuarioId);
    const consulta = this.supabase.getClient().from('permisos_usuario');
    const { error } =
      acceso === null
        ? await consulta.delete().eq('usuario_id', usuarioId).eq('area', area)
        : await consulta.upsert({
            usuario_id: usuarioId,
            area,
            acceso,
            otorgado_por: actor.id,
          });
    if (error) throw errorDeBase(error);
    await this.auditoria.registrar(actor, 'permiso', objetivo, {
      area,
      acceso,
    });
    return this.deUsuario(usuarioId);
  }

  async cambiarActivo(
    actor: QuienActua,
    usuarioId: string,
    activo: boolean,
  ): Promise<void> {
    if (actor.id === usuarioId) {
      throw new ConflictException('No puedes suspender tu propia cuenta.');
    }
    const objetivo = await this.perfil(usuarioId);
    if (!activo) await this.exigirOtroAdmin(objetivo);
    const { error } = await this.supabase
      .getClient()
      .from('perfiles_staff')
      .update({ activo })
      .eq('id', usuarioId);
    if (error) throw errorDeBase(error);
    await this.auditoria.registrar(
      actor,
      activo ? 'reactivar' : 'suspender',
      objetivo,
    );
  }

  /** Quedarse sin ningún admin activo dejaría el panel sin quien dé acceso. */
  async exigirOtroAdmin(objetivo: { id: string; rol: Rol }): Promise<void> {
    if (objetivo.rol !== 'admin') return;
    const { count, error } = await this.supabase
      .getClient()
      .from('perfiles_staff')
      .select('id', { count: 'exact', head: true })
      .eq('rol', 'admin')
      .eq('activo', true)
      .neq('id', objetivo.id);
    if (error) throw errorDeBase(error);
    if (!count) {
      throw new ConflictException(
        'Tiene que quedar al menos un administrador activo.',
      );
    }
  }

  async perfil(usuarioId: string): Promise<PerfilBasico> {
    const { data, error } = await this.supabase
      .getClient()
      .from('perfiles_staff')
      .select('id, email, rol, activo')
      .eq('id', usuarioId)
      .maybeSingle<PerfilBasico>();
    if (error) throw errorDeBase(error);
    if (!data)
      throw new NotFoundException('Esa persona no tiene acceso al panel.');
    return data;
  }
}
