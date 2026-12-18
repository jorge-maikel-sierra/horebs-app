import { Injectable, NotFoundException } from '@nestjs/common';
import type { PostgrestError } from '@supabase/supabase-js';
import { variantesTelefono } from '../clientes/actividad-reglas';
import { errorDeBase } from '../common/error-de-base';
import { SupabaseService } from '../supabase/supabase.service';
import { emparejarEntregas } from './emparejar-entregas';

const MAX_FILAS = 500;

export interface EntregaMensajeDto {
  mensaje_id: string;
  /** enviado ✓, entregado ✓✓, leido ✓✓ azul, fallido. */
  estado: string;
  fallo_detalle: string | null;
}

interface FilaConversacion {
  canal: string;
  identificador_externo: string;
}

interface FilaMensaje {
  id: string;
  created_at: string;
}

interface FilaLog {
  id: string;
  created_at: string;
  enviado_en: string | null;
  estado: string;
  fallo_detalle: string | null;
}

async function leer<T>(
  consulta: PromiseLike<{ data: T[] | null; error: PostgrestError | null }>,
): Promise<T[]> {
  const { data, error } = await consulta;
  if (error) throw errorDeBase(error);
  return data ?? [];
}

/** Las palomitas del chat: el estado de entrega de cada mensaje saliente de WhatsApp. */
@Injectable()
export class EntregasChatService {
  constructor(private readonly supabase: SupabaseService) {}

  async consultar(conversacionId: string): Promise<EntregaMensajeDto[]> {
    const db = this.supabase.getClient();
    const { data, error } = await db
      .from('conversaciones_bot')
      .select('canal, identificador_externo')
      .eq('id', conversacionId)
      .maybeSingle<FilaConversacion>();
    if (error) throw errorDeBase(error);
    if (!data) throw new NotFoundException('Conversación no encontrada.');
    // Solo WhatsApp manda estados de entrega por el webhook.
    if (data.canal !== 'whatsapp') return [];

    const variantes = variantesTelefono(data.identificador_externo);
    const [mensajes, log] = await Promise.all([
      leer(
        db
          .from('mensajes_conversacion')
          .select('id, created_at')
          .eq('conversacion_id', conversacionId)
          .in('direccion', ['saliente_bot', 'saliente_humano'])
          .order('created_at', { ascending: false })
          .limit(MAX_FILAS)
          .returns<FilaMensaje[]>(),
      ),
      leer(
        db
          .from('comunicaciones_log')
          .select('id, created_at, enviado_en, estado, fallo_detalle')
          .in('telefono', variantes)
          .order('created_at', { ascending: false })
          .limit(MAX_FILAS)
          .returns<FilaLog[]>(),
      ),
    ]);
    const pares = emparejarEntregas(
      mensajes,
      log.map((l) => ({ id: l.id, ocurrio_en: l.enviado_en ?? l.created_at })),
    );
    const porId = new Map(log.map((l) => [l.id, l]));
    return [...pares].flatMap(([mensajeId, entregaId]) => {
      const fila = porId.get(entregaId);
      return fila
        ? [
            {
              mensaje_id: mensajeId,
              estado: fila.estado,
              fallo_detalle: fila.fallo_detalle,
            },
          ]
        : [];
    });
  }
}
