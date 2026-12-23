import { Injectable, NotFoundException } from '@nestjs/common';
import type { PostgrestError } from '@supabase/supabase-js';
import { emparejarEntregas } from '../comunicaciones/emparejar-entregas';
import { errorDeBase } from '../common/error-de-base';
import { SupabaseService } from '../supabase/supabase.service';
import {
  anuncioDePedido,
  anuncioDeConversacion,
  conversacionAEventos,
  eventoMetaAEvento,
  limiteActividad,
  logAEvento,
  mensajeAEvento,
  paginarEventos,
  pedidoAEventos,
  plantillaAEvento,
  puntosAEvento,
  unirAnuncios,
  variantesTelefono,
} from './actividad-reglas';
import {
  CONVERSACION_ACTIVIDAD_SELECT,
  LOG_SELECT,
  MENSAJE_SELECT,
  PEDIDO_ACTIVIDAD_SELECT,
  PLANTILLA_SELECT,
  type ActividadClienteDto,
  type ConsultaActividad,
  type EventoActividadDto,
  type FilaConversacionActividad,
  type FilaEventoMetaActividad,
  type FilaLogActividad,
  type FilaMensajeActividad,
  type FilaPedidoActividad,
  type FilaPlantillaActividad,
  type FilaPuntosActividad,
} from './actividad.tipos';

const MAX_FILAS_ACOTADAS = 500;

async function leer<T>(
  consulta: PromiseLike<{ data: T[] | null; error: PostgrestError | null }>,
): Promise<T[]> {
  const { data, error } = await consulta;
  if (error) throw errorDeBase(error);
  return data ?? [];
}

/**
 * Línea de tiempo del cliente (mini CRM): junta lo que ya queda registrado en
 * chats, plantillas, pedidos, anuncios, puntos y eventos a Meta. Solo lee.
 */
@Injectable()
export class ActividadClienteService {
  constructor(private readonly supabase: SupabaseService) {}

  async consultar(
    clienteId: string,
    consulta: ConsultaActividad,
  ): Promise<ActividadClienteDto> {
    const limite = limiteActividad(consulta.limit);
    const telefono = await this.telefonoDe(clienteId);
    const variantes = variantesTelefono(telefono);
    const pedidos = await this.pedidos(clienteId);
    const conversaciones = await this.conversaciones(variantes, pedidos);
    const idsChat = conversaciones.map((c) => c.id);
    const [mensajes, plantillas, puntos, meta, sinPromos, entregas] =
      await Promise.all([
        this.mensajes(idsChat, limite, consulta.antes),
        this.plantillas(clienteId, variantes, limite, consulta.antes),
        this.puntos(clienteId),
        this.eventosMeta(pedidos.map((p) => p.id)),
        this.sinPromociones(variantes),
        this.entregas(clienteId, variantes, limite, consulta.antes),
      ]);
    const eventos = this.armarEventos({
      mensajes,
      plantillas,
      entregas,
      pedidos,
      conversaciones,
      puntos,
      meta,
    });
    return {
      ...paginarEventos(eventos, limite, consulta.antes),
      conversaciones: conversaciones.map((c) => ({
        id: c.id,
        canal: c.canal,
        estado: c.estado,
        ultima_interaccion: c.ultima_interaccion,
      })),
      anuncios: unirAnuncios(
        [
          ...conversaciones.map(anuncioDeConversacion),
          ...pedidos.map(anuncioDePedido),
        ].filter((a) => a !== null),
      ),
      sin_promociones: sinPromos,
    };
  }

  private armarEventos(f: {
    mensajes: FilaMensajeActividad[];
    plantillas: FilaPlantillaActividad[];
    entregas: FilaLogActividad[];
    pedidos: FilaPedidoActividad[];
    conversaciones: FilaConversacionActividad[];
    puntos: FilaPuntosActividad[];
    meta: FilaEventoMetaActividad[];
  }): EventoActividadDto[] {
    const canalDe = new Map(f.conversaciones.map((c) => [c.id, c.canal]));
    // Una plantilla ya trae su propio estado de entrega: no se repite desde el registro.
    const idsPlantilla = new Set(f.plantillas.map((p) => p.mensaje_id));
    const entregas = f.entregas.filter((e) => !idsPlantilla.has(e.id_externo));
    // Palomitas: el estado del registro se une al mensaje que lo originó.
    const pares = emparejarEntregas(
      f.mensajes.filter((m) => m.direccion !== 'entrante'),
      entregas.map((e) => ({
        id: e.id,
        ocurrio_en: e.enviado_en ?? e.created_at,
      })),
    );
    const estadoDe = new Map(entregas.map((e) => [e.id, e.estado]));
    const unidas = new Set(pares.values());
    return [
      ...f.mensajes.map((m) =>
        mensajeAEvento(
          m,
          canalDe.get(m.conversacion_id) ?? 'whatsapp',
          estadoDe.get(pares.get(m.id) ?? '') ?? null,
        ),
      ),
      ...f.plantillas.map(plantillaAEvento),
      ...entregas.filter((e) => !unidas.has(e.id)).map(logAEvento),
      ...f.pedidos.flatMap(pedidoAEventos),
      ...f.conversaciones.flatMap(conversacionAEventos),
      ...f.puntos.map(puntosAEvento),
      ...f.meta.map(eventoMetaAEvento),
    ];
  }

  private async telefonoDe(clienteId: string): Promise<string | null> {
    const { data, error } = await this.supabase
      .getClient()
      .from('clientes')
      .select('telefono')
      .eq('id', clienteId)
      .maybeSingle<{ telefono: string | null }>();
    if (error) throw errorDeBase(error);
    if (!data) throw new NotFoundException('Cliente no encontrado.');
    return data.telefono;
  }

  private pedidos(clienteId: string): Promise<FilaPedidoActividad[]> {
    return leer(
      this.supabase
        .getClient()
        .from('pedidos')
        .select(PEDIDO_ACTIVIDAD_SELECT)
        .eq('cliente_id', clienteId)
        .order('created_at', { ascending: false })
        .limit(MAX_FILAS_ACOTADAS)
        .returns<FilaPedidoActividad[]>(),
    );
  }

  /** Chats del cliente: por su número (WhatsApp) y por los chats desde donde hizo pedidos (Messenger e Instagram). */
  private conversaciones(
    variantes: string[],
    pedidos: FilaPedidoActividad[],
  ): Promise<FilaConversacionActividad[]> {
    const ids = pedidos.map((p) => p.conversacion_id).filter(Boolean);
    const filtros = [
      ...(variantes.length
        ? [
            `identificador_externo.in.(${variantes.join(',')})`,
            `telefono.in.(${variantes.join(',')})`,
          ]
        : []),
      ...(ids.length ? [`id.in.(${ids.join(',')})`] : []),
    ];
    if (!filtros.length) return Promise.resolve([]);
    return leer(
      this.supabase
        .getClient()
        .from('conversaciones_bot')
        .select(CONVERSACION_ACTIVIDAD_SELECT)
        .or(filtros.join(','))
        .returns<FilaConversacionActividad[]>(),
    );
  }

  private async mensajes(
    conversaciones: string[],
    limite: number,
    antes: string | undefined,
  ): Promise<FilaMensajeActividad[]> {
    if (!conversaciones.length) return [];
    let consulta = this.supabase
      .getClient()
      .from('mensajes_conversacion')
      .select(MENSAJE_SELECT)
      .in('conversacion_id', conversaciones);
    if (antes) consulta = consulta.lt('created_at', antes);
    // limite + 1: así se sabe si queda otra página sin traer todo el historial.
    return leer(
      consulta
        .order('created_at', { ascending: false })
        .limit(limite + 1)
        .returns<FilaMensajeActividad[]>(),
    );
  }

  private async plantillas(
    clienteId: string,
    variantes: string[],
    limite: number,
    antes: string | undefined,
  ): Promise<FilaPlantillaActividad[]> {
    const telefonos = variantes.length
      ? `,telefono.in.(${variantes.join(',')})`
      : '';
    let consulta = this.supabase
      .getClient()
      .from('envios_plantilla')
      .select(PLANTILLA_SELECT)
      .or(`cliente_id.eq.${clienteId}${telefonos}`);
    if (antes) consulta = consulta.lt('enviado_en', antes);
    return leer(
      consulta
        .order('enviado_en', { ascending: false })
        .limit(limite + 1)
        .returns<FilaPlantillaActividad[]>(),
    );
  }

  private async entregas(
    clienteId: string,
    variantes: string[],
    limite: number,
    antes: string | undefined,
  ): Promise<FilaLogActividad[]> {
    const telefonos = variantes.length
      ? `,telefono.in.(${variantes.join(',')})`
      : '';
    let consulta = this.supabase
      .getClient()
      .from('comunicaciones_log')
      .select(LOG_SELECT)
      .or(`cliente_id.eq.${clienteId}${telefonos}`);
    if (antes) consulta = consulta.lt('created_at', antes);
    return leer(
      consulta
        .order('created_at', { ascending: false })
        .limit(limite + 1)
        .returns<FilaLogActividad[]>(),
    );
  }

  private puntos(clienteId: string): Promise<FilaPuntosActividad[]> {
    return leer(
      this.supabase
        .getClient()
        .from('movimientos_puntos')
        .select('id, tipo, puntos, motivo, created_at')
        .eq('cliente_id', clienteId)
        .order('created_at', { ascending: false })
        .limit(MAX_FILAS_ACOTADAS)
        .returns<FilaPuntosActividad[]>(),
    );
  }

  private eventosMeta(pedidoIds: string[]): Promise<FilaEventoMetaActividad[]> {
    if (!pedidoIds.length) return Promise.resolve([]);
    return leer(
      this.supabase
        .getClient()
        .from('eventos_meta_enviados')
        .select('evento, referencia_id, enviado_en')
        .in('referencia_id', pedidoIds)
        .returns<FilaEventoMetaActividad[]>(),
    );
  }

  private async sinPromociones(variantes: string[]): Promise<boolean> {
    if (!variantes.length) return false;
    const filas = await leer(
      this.supabase
        .getClient()
        .from('contactos_sin_promociones')
        .select('telefono')
        .in('telefono', variantes)
        .limit(1)
        .returns<{ telefono: string }[]>(),
    );
    return filas.length > 0;
  }
}
