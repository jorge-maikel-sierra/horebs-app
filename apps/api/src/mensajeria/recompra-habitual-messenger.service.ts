import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { CatalogService } from '../catalog/catalog.service';
import { errorDeBase } from '../common/error-de-base';
import { SupabaseService } from '../supabase/supabase.service';
import { VENTANA_SESION_MS } from './avisos-pedido';
import { ConversacionesService } from './conversaciones.service';
import { diaLocal } from './fechas-bogota';
import { MetaGraphService } from './meta-graph.service';
import { BOTONES_LO_MISMO_SOCIAL } from './recompra-social';
import {
  claveHabitualMessenger,
  claveHabitualWhatsapp,
  textoLoMismoDeSiempre,
  tocaHabitualMessenger,
} from './recompra-habitual-messenger';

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
}

/**
 * "¿Lo mismo de siempre?" por Messenger el día y a la hora en que el cliente
 * suele pedir (decisión del dueño, 3 dic 2026), solo con la ventana de 24 h
 * abierta. El botón repite el último pedido de ese chat.
 */
@Injectable()
export class RecompraHabitualMessengerService {
  private readonly logger = new Logger(RecompraHabitualMessengerService.name);

  constructor(
    private readonly supabase: SupabaseService,
    private readonly catalog: CatalogService,
    private readonly conversaciones: ConversacionesService,
    private readonly metaGraph: MetaGraphService,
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
    for (const chat of await this.chatsAbiertos(ahora)) {
      const oferta = await this.ofertaPara(chat, ahora);
      if (oferta && (await this.enviar(oferta, diaLocal(ahora)))) enviados++;
    }
    return enviados;
  }

  /** Chats de Messenger con la ventana de 24 h abierta y sin una persona atendiendo. */
  private async chatsAbiertos(ahora: Date): Promise<FilaChat[]> {
    const desde = new Date(ahora.getTime() - VENTANA_SESION_MS).toISOString();
    const { data, error } = await this.supabase
      .getClient()
      .from('conversaciones_bot')
      .select('id, identificador_externo, ultima_interaccion')
      .eq('canal', 'messenger')
      .neq('estado', 'derivado')
      .gte('ultima_interaccion', desde)
      .returns<FilaChat[]>();
    if (error) throw errorDeBase(error);
    return data ?? [];
  }

  private async ofertaPara(
    chat: FilaChat,
    ahora: Date,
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
    if (!tocaHabitualMessenger({ pedidos, ultimaInteraccion }, ahora)) {
      return null;
    }
    return {
      chat,
      clienteId: ultimo.cliente_id,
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
      await this.metaGraph.enviarBotones(
        'messenger',
        oferta.chat.identificador_externo,
        texto,
        BOTONES_LO_MISMO_SOCIAL,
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
    this.logger.log(`Recompra por costumbre enviada — chat ${oferta.chat.id}`);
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
