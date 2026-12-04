import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { CatalogService } from '../catalog/catalog.service';
import { errorDeBase } from '../common/error-de-base';
import { SupabaseService } from '../supabase/supabase.service';
import { dentroDeLaVentana, VENTANA_SESION_MS } from './avisos-pedido';
import { ConversacionesService } from './conversaciones.service';
import { diaLocal } from './fechas-bogota';
import {
  claveHabitualMessenger,
  claveHabitualWhatsapp,
  textoLoMismoDeSiempre,
  tocaHabitualMessenger,
} from './recompra-habitual-messenger';
import { SuscripcionesMessengerService } from './suscripciones-messenger.service';

const NOMBRE_ENVIO = 'messenger_recompra_habitual';

const DUPLICADO = '23505';

interface FilaChat {
  id: string;
  identificador_externo: string;
  ultima_interaccion: string;
}

interface UltimoPedidoChat {
  cliente_id: string | null;
  items_pedido: { variante_id: string; cantidad: number }[] | null;
}

/** Lo que hace falta para mandarle la oferta a un chat. */
interface Oferta {
  chat: FilaChat;
  clienteId: string;
  items: { varianteId: string; cantidad: number }[];
  /** Token de marketing si la ventana está cerrada; null si se manda por la ventana. */
  token: string | null;
}

/**
 * "¿Lo mismo de siempre?" por Messenger el día y a la hora en que el cliente
 * suele pedir (decisión del dueño, 3 dic 2026), con la ventana de 24 h
 * abierta o, si el cliente aceptó los mensajes de marketing, sin ella. El
 * botón repite el último pedido de ese chat.
 */
@Injectable()
export class RecompraHabitualMessengerService {
  private readonly logger = new Logger(RecompraHabitualMessengerService.name);

  constructor(
    private readonly supabase: SupabaseService,
    private readonly catalog: CatalogService,
    private readonly conversaciones: ConversacionesService,
    private readonly suscripciones: SuscripcionesMessengerService,
  ) {}

  @Cron('*/15 11-20 * * *', {
    name: 'recompra-habitual-messenger',
    timeZone: 'America/Bogota',
  })
  async correr(): Promise<void> {
    try {
      await this.enviarPendientes(new Date());
    } catch (err) {
      this.logger.error(
        `Error en la recompra por costumbre de Messenger: ${(err as Error).message}`,
      );
    }
  }

  async enviarPendientes(ahora: Date): Promise<number> {
    let enviados = 0;
    const suscritos = await this.suscripciones.suscritosParaEnviar(ahora);
    for (const chat of await this.chatsAlcanzables(ahora, suscritos)) {
      const token = dentroDeLaVentana(new Date(chat.ultima_interaccion), ahora)
        ? null
        : (suscritos.get(chat.identificador_externo) ?? null);
      const oferta = await this.ofertaPara(chat, ahora, token);
      if (oferta && (await this.enviar(oferta, diaLocal(ahora)))) enviados++;
    }
    return enviados;
  }

  /**
   * Chats de Messenger sin una persona atendiendo: los de ventana abierta y
   * los de clientes suscritos a los mensajes de marketing.
   */
  private async chatsAlcanzables(
    ahora: Date,
    suscritos: Map<string, string>,
  ): Promise<FilaChat[]> {
    const desde = new Date(ahora.getTime() - VENTANA_SESION_MS).toISOString();
    const abiertos = await this.chats({ desde });
    if (suscritos.size === 0) return abiertos;
    const deSuscritos = await this.chats({ psids: [...suscritos.keys()] });
    const porId = new Map(
      [...abiertos, ...deSuscritos].map((c) => [c.id, c] as const),
    );
    return [...porId.values()];
  }

  private async chats(
    filtro: { desde: string } | { psids: string[] },
  ): Promise<FilaChat[]> {
    const base = this.supabase
      .getClient()
      .from('conversaciones_bot')
      .select('id, identificador_externo, ultima_interaccion')
      .eq('canal', 'messenger')
      .neq('estado', 'derivado');
    const consulta =
      'desde' in filtro
        ? base.gte('ultima_interaccion', filtro.desde)
        : base.in('identificador_externo', filtro.psids);
    const { data, error } = await consulta.returns<FilaChat[]>();
    if (error) throw errorDeBase(error);
    return data ?? [];
  }

  private async ofertaPara(
    chat: FilaChat,
    ahora: Date,
    token: string | null,
  ): Promise<Oferta | null> {
    const db = this.supabase.getClient();
    const { data: ultimo, error } = await db
      .from('pedidos')
      .select('cliente_id, items_pedido(variante_id, cantidad)')
      .eq('conversacion_id', chat.id)
      .neq('estado', 'cancelado')
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle<UltimoPedidoChat>();
    if (error) throw errorDeBase(error);
    if (!ultimo?.cliente_id) return null;
    const pedidos = await this.fechasDePedidos(ultimo.cliente_id);
    const ultimaInteraccion = new Date(chat.ultima_interaccion);
    const candidato = { pedidos, ultimaInteraccion, suscrito: token !== null };
    if (!tocaHabitualMessenger(candidato, ahora)) {
      return null;
    }
    return {
      chat,
      clienteId: ultimo.cliente_id,
      token,
      items: (ultimo.items_pedido ?? []).map((i) => ({
        varianteId: i.variante_id,
        cantidad: i.cantidad,
      })),
    };
  }

  /** Todos sus pedidos, de cualquier canal: la costumbre incluye la caja y la web. */
  private async fechasDePedidos(clienteId: string): Promise<Date[]> {
    const { data, error } = await this.supabase
      .getClient()
      .from('pedidos')
      .select('created_at')
      .eq('cliente_id', clienteId)
      .neq('estado', 'cancelado')
      .returns<{ created_at: string }[]>();
    if (error) throw errorDeBase(error);
    return (data ?? []).map((p) => new Date(p.created_at));
  }

  /** Reserva la clave del día (sin duplicar con WhatsApp ni entre corridas) y manda. */
  private async enviar(oferta: Oferta, hoy: string): Promise<boolean> {
    const { disponibles } = await this.catalog.resolverCarrito(oferta.items);
    if (disponibles.length === 0) return false;
    if (await this.yaSalioPorWhatsapp(oferta.clienteId, hoy)) return false;
    const reserva = await this.reservar(oferta, hoy);
    if (!reserva) return false;
    const texto = textoLoMismoDeSiempre(disponibles);
    try {
      await this.suscripciones.enviarLoMismo(
        { psid: oferta.chat.identificador_externo, token: oferta.token },
        texto,
        disponibles,
      );
    } catch (err) {
      await this.marcar(reserva, 'error', (err as Error).message);
      this.logger.warn(
        `No se pudo mandar la recompra por costumbre al chat ${oferta.chat.id}: ${(err as Error).message}`,
      );
      return false;
    }
    await this.marcar(reserva, 'enviado', null);
    await this.conversaciones.registrarMensaje(
      oferta.chat.id,
      'saliente_bot',
      texto,
    );
    this.logger.log(
      `Recompra por costumbre enviada — chat ${oferta.chat.id}${oferta.token ? ' (mensaje de marketing)' : ''}`,
    );
    return true;
  }

  private async yaSalioPorWhatsapp(
    clienteId: string,
    hoy: string,
  ): Promise<boolean> {
    const { count, error } = await this.supabase
      .getClient()
      .from('envios_plantilla')
      .select('id', { count: 'exact', head: true })
      .eq('clave', claveHabitualWhatsapp(clienteId, hoy))
      .in('estado', ['reservado', 'enviado']);
    if (error) throw errorDeBase(error);
    return (count ?? 0) > 0;
  }

  private async reservar(oferta: Oferta, hoy: string): Promise<string | null> {
    const { data, error } = await this.supabase
      .getClient()
      .from('envios_plantilla')
      .insert({
        clave: claveHabitualMessenger(oferta.clienteId, hoy),
        plantilla: NOMBRE_ENVIO,
        telefono: oferta.chat.identificador_externo,
        cliente_id: oferta.clienteId,
      })
      .select('id')
      .maybeSingle<{ id: string }>();
    if (error) {
      if ((error as { code?: string }).code === DUPLICADO) return null;
      throw errorDeBase(error);
    }
    return data?.id ?? null;
  }

  private async marcar(
    id: string,
    estado: 'enviado' | 'error',
    detalle: string | null,
  ): Promise<void> {
    const { error } = await this.supabase
      .getClient()
      .from('envios_plantilla')
      .update({ estado, error: detalle })
      .eq('id', id);
    if (error) throw errorDeBase(error);
  }
}
