import type { SupabaseClient } from '@supabase/supabase-js';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { errorDeBase } from '../common/error-de-base';
import { SupabaseService } from '../supabase/supabase.service';

const TABLA = 'respuestas_rapidas';
const COLUMNAS = 'id, atajo, texto';
const ATAJO_VALIDO = /^[a-z0-9_-]{1,30}$/;

export interface RespuestaRapidaInput {
  atajo: string;
  texto: string;
}

export interface RespuestaRapidaDto extends RespuestaRapidaInput {
  id: string;
}

/** "/Catálogo " → "catalogo": el atajo se escribe como en WhatsApp. */
export function normalizarAtajo(atajo: string): string {
  const limpio = atajo
    .trim()
    .replace(/^\/+/, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (!ATAJO_VALIDO.test(limpio)) {
    throw new BadRequestException(
      'El atajo solo admite letras, números, "-" y "_" (máximo 30).',
    );
  }
  return limpio;
}

/** Textos que el equipo inserta con "/" al contestar desde el panel. */
@Injectable()
export class RespuestasRapidasService {
  constructor(private readonly supabase: SupabaseService) {}

  async listar(): Promise<RespuestaRapidaDto[]> {
    const { data, error } = await this.tabla()
      .select(COLUMNAS)
      .order('atajo', { ascending: true })
      .returns<RespuestaRapidaDto[]>();
    if (error) throw errorDeBase(error);
    return data ?? [];
  }

  async crear(datos: RespuestaRapidaInput): Promise<RespuestaRapidaDto> {
    const { data, error } = await this.tabla()
      .insert(this.fila(datos))
      .select(COLUMNAS)
      .single<RespuestaRapidaDto>();
    if (error) throw errorDeBase(error);
    return data;
  }

  async editar(
    id: string,
    datos: RespuestaRapidaInput,
  ): Promise<RespuestaRapidaDto> {
    const { data, error } = await this.tabla()
      .update(this.fila(datos))
      .eq('id', id)
      .select(COLUMNAS)
      .maybeSingle<RespuestaRapidaDto>();
    if (error) throw errorDeBase(error);
    if (!data) throw new NotFoundException('Respuesta rápida no encontrada.');
    return data;
  }

  async eliminar(id: string): Promise<void> {
    const { error } = await this.tabla().delete().eq('id', id);
    if (error) throw errorDeBase(error);
  }

  private fila(datos: RespuestaRapidaInput): RespuestaRapidaInput {
    return {
      atajo: normalizarAtajo(datos.atajo),
      texto: datos.texto.trim(),
    };
  }

  private tabla(): ReturnType<SupabaseClient['from']> {
    return this.supabase.getClient().from(TABLA);
  }
}
