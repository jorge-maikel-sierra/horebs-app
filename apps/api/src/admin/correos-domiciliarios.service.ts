import type { SupabaseClient } from '@supabase/supabase-js';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { errorDeBase } from '../common/error-de-base';
import { SupabaseService } from '../supabase/supabase.service';

const TABLA = 'correos_domiciliarios';
const COLUMNAS = 'id, correo, nombre, activo';
const CORREO_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface CrearCorreoDomiciliarioInput {
  correo: string;
  nombre?: string | null;
}

export interface CorreoDomiciliarioDto {
  id: string;
  correo: string;
  nombre: string | null;
  activo: boolean;
}

/** " Moto@Correo.co " → "moto@correo.co"; 400 si no parece un correo. */
export function normalizarCorreo(crudo: string): string {
  const correo = crudo.trim().toLowerCase();
  if (!CORREO_VALIDO.test(correo)) {
    throw new BadRequestException('El correo no es válido.');
  }
  return correo;
}

/**
 * Los domiciliarios. El interruptor `activo` deja pausar a uno sin borrarlo:
 * no aparece para asignarle domicilios. Su correo es el mismo con el que entra
 * al panel, y así se sabe qué pedidos son suyos.
 */
@Injectable()
export class CorreosDomiciliariosService {
  constructor(private readonly supabase: SupabaseService) {}

  async listar(): Promise<CorreoDomiciliarioDto[]> {
    const { data, error } = await this.tabla()
      .select(COLUMNAS)
      .order('created_at', { ascending: true })
      .returns<CorreoDomiciliarioDto[]>();
    if (error) throw errorDeBase(error);
    return data ?? [];
  }

  async obtener(id: string): Promise<CorreoDomiciliarioDto> {
    const { data, error } = await this.tabla()
      .select(COLUMNAS)
      .eq('id', id)
      .maybeSingle<CorreoDomiciliarioDto>();
    if (error) throw errorDeBase(error);
    if (!data) throw new NotFoundException('Domiciliario no encontrado.');
    return data;
  }

  async crear(
    datos: CrearCorreoDomiciliarioInput,
  ): Promise<CorreoDomiciliarioDto> {
    const { data, error } = await this.tabla()
      .insert({
        correo: normalizarCorreo(datos.correo),
        nombre: datos.nombre?.trim() || null,
      })
      .select(COLUMNAS)
      .single<CorreoDomiciliarioDto>();
    if (error) throw errorDeBase(error);
    return data;
  }

  /** El domiciliario de una cuenta del panel, por el correo con que se le dio acceso. */
  async deUsuario(usuarioId: string): Promise<CorreoDomiciliarioDto | null> {
    const { data: perfil, error: errorPerfil } = await this.supabase
      .getClient()
      .from('perfiles_staff')
      .select('email')
      .eq('id', usuarioId)
      .maybeSingle<{ email: string }>();
    if (errorPerfil) throw errorDeBase(errorPerfil);
    if (!perfil) return null;
    const { data, error } = await this.tabla()
      .select(COLUMNAS)
      .eq('correo', perfil.email.toLowerCase())
      .maybeSingle<CorreoDomiciliarioDto>();
    if (error) throw errorDeBase(error);
    return data;
  }

  /** Deja a la persona lista para asignarle domicilios; si ya estaba, conserva su nombre. */
  async habilitar(correo: string, nombre: string | null): Promise<void> {
    const normalizado = normalizarCorreo(correo);
    const { error } = await this.tabla().upsert(
      { correo: normalizado, nombre },
      { onConflict: 'correo', ignoreDuplicates: true },
    );
    if (error) throw errorDeBase(error);
    await this.activarPorCorreo(normalizado, true);
  }

  async pausar(correo: string): Promise<void> {
    await this.activarPorCorreo(correo.toLowerCase(), false);
  }

  private async activarPorCorreo(
    correo: string,
    activo: boolean,
  ): Promise<void> {
    const { error } = await this.tabla()
      .update({ activo })
      .eq('correo', correo);
    if (error) throw errorDeBase(error);
  }

  async cambiarActivo(
    id: string,
    activo: boolean,
  ): Promise<CorreoDomiciliarioDto> {
    const { data, error } = await this.tabla()
      .update({ activo })
      .eq('id', id)
      .select(COLUMNAS)
      .maybeSingle<CorreoDomiciliarioDto>();
    if (error) throw errorDeBase(error);
    if (!data) throw new NotFoundException('Correo no encontrado.');
    return data;
  }

  async eliminar(id: string): Promise<void> {
    const { error } = await this.tabla().delete().eq('id', id);
    if (error) throw errorDeBase(error);
  }

  private tabla(): ReturnType<SupabaseClient['from']> {
    return this.supabase.getClient().from(TABLA);
  }
}
