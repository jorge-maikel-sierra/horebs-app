import { Injectable } from '@nestjs/common';
import { errorDeBase } from '../common/error-de-base';
import type {
  CanalMensajeria,
  DireccionMensaje,
  EstadoConversacion,
} from '../mensajeria/conversaciones.tipos';
import { SupabaseService } from '../supabase/supabase.service';

const LIMITE_RECIENTES = 30;
const LARGO_VISTA_PREVIA = 140;

export interface FilaMensajeReciente {
  id: string;
  conversacion_id: string;
  direccion: DireccionMensaje;
  texto: string;
  created_at: string;
  conversaciones_bot: {
    canal: CanalMensajeria;
    estado: EstadoConversacion;
    identificador_externo: string;
  };
}

export interface MensajeRecienteDto {
  id: string;
  conversacion_id: string;
  direccion: DireccionMensaje;
  texto: string;
  created_at: string;
  canal: CanalMensajeria;
  estado: EstadoConversacion;
  /** Número del cliente; en Messenger e Instagram el id no le dice nada al equipo. */
  telefono: string | null;
}

export function aMensajeReciente(
  fila: FilaMensajeReciente,
): MensajeRecienteDto {
  const { conversaciones_bot: hilo, texto, ...mensaje } = fila;
  return {
    ...mensaje,
    texto: texto.slice(0, LARGO_VISTA_PREVIA),
    canal: hilo.canal,
    estado: hilo.estado,
    telefono: hilo.canal === 'whatsapp' ? hilo.identificador_externo : null,
  };
}

/** Lo último que pasó en los chats: el panel lo consulta para sonar y avisar. */
@Injectable()
export class MensajesRecientesService {
  constructor(private readonly supabase: SupabaseService) {}

  async listar(): Promise<MensajeRecienteDto[]> {
    const { data, error } = await this.supabase
      .getClient()
      .from('mensajes_conversacion')
      .select(
        'id, conversacion_id, direccion, texto, created_at, conversaciones_bot!inner(canal, estado, identificador_externo)',
      )
      .neq('direccion', 'saliente_humano')
      .order('created_at', { ascending: false })
      .limit(LIMITE_RECIENTES)
      .returns<FilaMensajeReciente[]>();
    if (error) throw errorDeBase(error);
    return (data ?? []).map(aMensajeReciente);
  }
}
