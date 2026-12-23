import { Injectable } from '@nestjs/common';
import { errorDeBase } from '../common/error-de-base';
import { inicioDiaBogota } from '../common/horario';
import { SupabaseService } from '../supabase/supabase.service';
import {
  campanasRecientes,
  rendimientoPorAnuncio,
  rendimientoPorCampana,
  resumenGeneral,
  type AnuncioRendimientoDto,
  type CampanaRendimientoDto,
  type CampanaReciente,
  type FilaCreativo,
  type FilaGastoDia,
  type FilaPedidoTablero,
  type ResumenGeneralDto,
} from './anuncios-gasto';
import {
  DIAS_TABLERO_DEFECTO,
  fechaHaceDias,
  rendimientoPorOrigen,
  type FilaConversacionOrigen,
  type FilaPedidoOrigen,
  type RendimientoOrigenDto,
} from './anuncios-reglas';
import {
  SEMANAS_TABLERO,
  inicioTablero,
  tableroSemanal,
  type FilaChatAnuncio,
  type FilaGastoSemana,
  type FilaPedidoAnuncio,
  type SemanaDto,
} from './anuncios-semanas';

export interface TableroAnunciosDto {
  desde: string;
  origenes: RendimientoOrigenDto[];
  general: ResumenGeneralDto;
  campanas: CampanaRendimientoDto[];
  anuncios: AnuncioRendimientoDto[];
  /** Último día con gasto sincronizado; null si Meta aún no se ha conectado. */
  gasto_hasta: string | null;
}

const COLUMNAS_PEDIDO =
  'id, total, estado, cliente_id, origen_fuente, origen_anuncio_id, origen_ref, origen_campana_id, atribucion_web, items_pedido(cantidad, subtotal, variantes_producto!items_pedido_variante_id_fkey(costo))';
const COLUMNAS_GASTO =
  'fecha, anuncio_id, campana_id, campana_nombre, gasto, impresiones, alcance, clics, frecuencia, conversaciones, clics_enlace';
const COLUMNAS_CREATIVO =
  'anuncio_id, nombre, estado, miniatura_url, titulo, texto';

export interface TableroSemanalDto {
  semanas: SemanaDto[];
}

const COLUMNAS_CHAT_ANUNCIO =
  'id, canal, identificador_externo, origen_anuncio_id, origen_titulo, origen_capturado_en, carrito_en';
const COLUMNAS_PEDIDO_ANUNCIO =
  'id, conversacion_id, origen_anuncio_id, estado, total, created_at, clientes(telefono)';

type FilaPedidoCompleta = FilaPedidoOrigen & FilaPedidoTablero;

interface DatosTablero {
  conversaciones: FilaConversacionOrigen[];
  pedidos: FilaPedidoCompleta[];
  gasto: FilaGastoDia[];
  nuevos: Set<string>;
  creativos: FilaCreativo[];
}

/** Ventas, conversaciones y gasto por anuncio, campaña o enlace con `ref`. */
@Injectable()
export class AnunciosAdminService {
  constructor(private readonly supabase: SupabaseService) {}

  async tablero(desde?: string): Promise<TableroAnunciosDto> {
    const dia = desde ?? fechaHaceDias(DIAS_TABLERO_DEFECTO);
    const d = await this.cargar(dia, inicioDiaBogota(dia));
    return {
      desde: dia,
      origenes: rendimientoPorOrigen(
        d.conversaciones,
        d.pedidos.filter((p) => p.origen_fuente !== null),
      ),
      general: resumenGeneral(d.gasto, d.pedidos),
      campanas: rendimientoPorCampana(d.gasto, d.pedidos, d.nuevos),
      anuncios: rendimientoPorAnuncio(d.gasto, d.creativos, d.pedidos),
      gasto_hasta: d.gasto.reduce<string | null>(
        (max, g) => (max === null || g.fecha > max ? g.fecha : max),
        null,
      ),
    };
  }

  private async cargar(dia: string, inicio: string): Promise<DatosTablero> {
    const client = this.supabase.getClient();
    const [conversaciones, pedidos, gasto, nuevos, creativos] =
      await Promise.all([
        client
          .from('conversaciones_bot')
          .select('origen_fuente, origen_anuncio_id, origen_ref, origen_titulo')
          .gte('origen_capturado_en', inicio)
          .returns<FilaConversacionOrigen[]>(),
        client
          .from('pedidos')
          .select(COLUMNAS_PEDIDO)
          .gte('created_at', inicio)
          .returns<FilaPedidoCompleta[]>(),
        client
          .from('anuncios_meta_diario')
          .select(COLUMNAS_GASTO)
          .gte('fecha', dia)
          .returns<FilaGastoDia[]>(),
        client
          .from('clientes')
          .select('id')
          .gte('created_at', inicio)
          .returns<{ id: string }[]>(),
        client
          .from('anuncios_meta_creativos')
          .select(COLUMNAS_CREATIVO)
          .returns<FilaCreativo[]>(),
      ]);
    for (const r of [conversaciones, pedidos, gasto, nuevos, creativos]) {
      if (r.error) throw errorDeBase(r.error);
    }
    return {
      conversaciones: conversaciones.data ?? [],
      pedidos: pedidos.data ?? [],
      gasto: gasto.data ?? [],
      nuevos: new Set((nuevos.data ?? []).map((c) => c.id)),
      creativos: creativos.data ?? [],
    };
  }

  /** Chats de anuncio → carrito → pedido → entregado, por semana, canal y anuncio. */
  async semanas(): Promise<TableroSemanalDto> {
    const inicio = inicioTablero();
    const desde = inicioDiaBogota(inicio);
    const client = this.supabase.getClient();
    const [chats, pedidos, gasto, creativos] = await Promise.all([
      client
        .from('conversaciones_bot')
        .select(COLUMNAS_CHAT_ANUNCIO)
        .not('origen_anuncio_id', 'is', null)
        .gte('origen_capturado_en', desde)
        .returns<FilaChatAnuncio[]>(),
      client
        .from('pedidos')
        .select(COLUMNAS_PEDIDO_ANUNCIO)
        .not('origen_anuncio_id', 'is', null)
        .gte('created_at', desde)
        .returns<FilaPedidoAnuncio[]>(),
      client
        .from('anuncios_meta_diario')
        .select('fecha, anuncio_id, gasto')
        .gte('fecha', inicio)
        .returns<FilaGastoSemana[]>(),
      client
        .from('anuncios_meta_creativos')
        .select(COLUMNAS_CREATIVO)
        .returns<FilaCreativo[]>(),
    ]);
    for (const r of [chats, pedidos, gasto, creativos]) {
      if (r.error) throw errorDeBase(r.error);
    }
    return {
      semanas: tableroSemanal(inicio, SEMANAS_TABLERO, {
        chats: chats.data ?? [],
        pedidos: pedidos.data ?? [],
        gasto: gasto.data ?? [],
        creativos: creativos.data ?? [],
      }),
    };
  }

  /** Campañas con gasto en los últimos 30 días, para el selector "¿Por qué anuncio llegó?" de la caja. */
  async campanasRecientes(): Promise<CampanaReciente[]> {
    const { data, error } = await this.supabase
      .getClient()
      .from('anuncios_meta_diario')
      .select(COLUMNAS_GASTO)
      .gte('fecha', fechaHaceDias(DIAS_TABLERO_DEFECTO))
      .returns<FilaGastoDia[]>();
    if (error) throw errorDeBase(error);
    return campanasRecientes(data ?? []);
  }
}
