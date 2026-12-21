import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { User } from '@supabase/supabase-js';
import { SupabaseService } from '../supabase/supabase.service';
import { errorDeBase } from '../common/error-de-base';
import type { Rol } from '../auth/roles.decorator';
import { CorreosDomiciliariosService } from './correos-domiciliarios.service';
import { AuditoriaPermisosService } from './auditoria-permisos.service';
import type { QuienActua } from './auditoria-permisos.service';
import { PermisosUsuariosService } from './permisos-usuarios.service';
import type { AjustesDePermisos } from './permisos-usuarios.service';

const MAX_PAGINAS_USUARIOS = 5;
const USUARIOS_POR_PAGINA = 200;

export interface UsuarioStaffDto {
  id: string;
  email: string;
  rol: Rol;
  cedula: string | null;
  created_at: string;
  activo: boolean;
  /** Áreas que el admin dio (true) o quitó (false) a esta persona. */
  permisos: AjustesDePermisos;
}

export interface AsignarRolInput {
  email: string;
  rol: Rol;
  cedula?: string;
}

const MAX_NOMBRE = 80;

/** El nombre que la persona dejó en su cuenta (formulario o Google). */
function nombreDeCuenta(usuario: User): string | null {
  const { nombre, apellido, full_name } = usuario.user_metadata as Partial<
    Record<string, string>
  >;
  const propio = [nombre, apellido].filter(Boolean).join(' ');
  return (propio || full_name || '').trim().slice(0, MAX_NOMBRE) || null;
}

/** Personal con acceso al panel: quién tiene qué rol. */
@Injectable()
export class UsuariosAdminService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly domiciliarios: CorreosDomiciliariosService,
    private readonly permisos: PermisosUsuariosService,
    private readonly auditoria: AuditoriaPermisosService,
  ) {}

  async listarUsuarios(): Promise<UsuarioStaffDto[]> {
    const { data, error } = await this.supabase
      .getClient()
      .from('perfiles_staff')
      .select('id, email, rol, cedula, created_at, activo')
      .order('created_at')
      .returns<Omit<UsuarioStaffDto, 'permisos'>[]>();

    if (error) throw errorDeBase(error);
    const ajustes = await this.permisos.deTodos();
    return (data ?? []).map((u) => ({
      ...u,
      permisos: ajustes.get(u.id) ?? {},
    }));
  }

  async asignarRol(
    { email, rol, cedula }: AsignarRolInput,
    actor: QuienActua,
  ): Promise<UsuarioStaffDto> {
    const client = this.supabase.getClient();
    const emailNormalizado = email.trim().toLowerCase();

    const usuario = await this.buscarUsuarioPorEmail(emailNormalizado);
    if (!usuario) {
      throw new NotFoundException(
        'Esa persona todavía no tiene una cuenta. Tiene que registrarse en /cuenta antes de poder asignarle un rol.',
      );
    }

    await this.validarCambioDeRol(actor, usuario.id, rol);

    const payload: Record<string, string | null> = {
      id: usuario.id,
      email: usuario.email ?? emailNormalizado,
      rol,
    };
    // Solo se toca la columna si esta llamada trae cedula — así reasignar
    // un rol sin repetirla no borra la que ya estaba guardada.
    if (cedula !== undefined) payload.cedula = cedula.trim() || null;

    const { data, error } = await client
      .from('perfiles_staff')
      .upsert(payload, { onConflict: 'id' })
      .select('id, email, rol, cedula, created_at, activo')
      .single<Omit<UsuarioStaffDto, 'permisos'>>();

    if (error) throw errorDeBase(error);
    await this.auditoria.registrar(actor, 'rol', data, { rol });
    if (rol === 'mesero') await this.quitarAvisos(usuario.id);
    if (rol === 'domiciliario') {
      await this.domiciliarios.habilitar(data.email, nombreDeCuenta(usuario));
    }
    return { ...data, permisos: await this.permisos.deUsuario(data.id) };
  }

  /** No te cambias el rol a ti mismo ni dejas el panel sin administrador. */
  private async validarCambioDeRol(
    actor: QuienActua,
    objetivoId: string,
    rolNuevo: Rol,
  ): Promise<void> {
    if (rolNuevo === 'admin') return;
    if (actor.id === objetivoId) {
      throw new ConflictException('No puedes cambiar tu propio rol.');
    }
    const { data } = await this.supabase
      .getClient()
      .from('perfiles_staff')
      .select('id, rol')
      .eq('id', objetivoId)
      .maybeSingle<{ id: string; rol: Rol }>();
    if (data) await this.permisos.exigirOtroAdmin(data);
  }

  /** Los avisos push traen los chats de los clientes: un mesero no los recibe. */
  private async quitarAvisos(usuarioId: string): Promise<void> {
    const { error } = await this.supabase
      .getClient()
      .from('push_suscripciones')
      .delete()
      .eq('usuario_id', usuarioId);
    if (error) throw errorDeBase(error);
  }

  async quitarRol(id: string, actor: QuienActua): Promise<void> {
    if (actor.id === id) {
      throw new ConflictException('No puedes quitarte tu propio acceso.');
    }
    await this.permisos.exigirOtroAdmin(await this.permisos.perfil(id));
    const { data, error } = await this.supabase
      .getClient()
      .from('perfiles_staff')
      .delete()
      .eq('id', id)
      .select('email, rol')
      .maybeSingle<{ email: string; rol: Rol }>();
    if (error) throw errorDeBase(error);
    if (data)
      await this.auditoria.registrar(actor, 'quitar', {
        id,
        email: data.email,
      });
    // Sin esto le seguirían llegando por correo las direcciones de los clientes.
    if (data?.rol === 'domiciliario') {
      await this.domiciliarios.pausar(data.email);
    }
  }

  private async buscarUsuarioPorEmail(email: string): Promise<User | null> {
    const client = this.supabase.getClient();
    for (let page = 1; page <= MAX_PAGINAS_USUARIOS; page++) {
      const { data, error } = await client.auth.admin.listUsers({
        page,
        perPage: USUARIOS_POR_PAGINA,
      });
      if (error) throw errorDeBase(error);

      const encontrado = data.users.find(
        (u) => u.email?.toLowerCase() === email,
      );
      if (encontrado) return encontrado;
      if (data.users.length < USUARIOS_POR_PAGINA) break;
    }

    return null;
  }
}
