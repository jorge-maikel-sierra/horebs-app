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
 * Correos que reciben los avisos de domicilio. El interruptor `activo` deja
 * pausar a un domiciliario sin borrarlo: MailService solo les escribe a los
 * activos.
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
