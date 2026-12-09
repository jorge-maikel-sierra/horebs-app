import { Injectable } from '@nestjs/common';
import { errorDeBase } from '../common/error-de-base';
import { SupabaseService } from '../supabase/supabase.service';
import { ConfigService } from '@nestjs/config';
import { consultarCalidadNumero, type CalidadNumero } from './calidad-numero';
import { telefono10, type PedidoTelefono } from './reactivacion';

const PAGINA = 1000;
const LOTE_IN = 200;

interface Pagina<T> {
  data: T[] | null;
  error: { message: string } | null;
}

interface FilaPedidoTel {
  id: string;
  created_at: string;
  clientes: { telefono: string | null } | null;
}

export interface FilaEnvioReactivacion {
  clave: string;
  leido_en: string | null;
  fallo_codigo: number | null;
}

/** Trae todas las filas de una consulta, de a 1.000 (el tope de Supabase). */
export async function todas<T>(
  consulta: (desde: number, hasta: number) => PromiseLike<Pagina<T>>,
): Promise<T[]> {
  const filas: T[] = [];
  for (let desde = 0; ; desde += PAGINA) {
    const { data, error } = await consulta(desde, desde + PAGINA - 1);
    if (error) throw errorDeBase(error);
    filas.push(...(data ?? []));
    if (!data || data.length < PAGINA) return filas;
  }
}

function enLotes<T>(lista: T[]): T[][] {
  const lotes: T[][] = [];
  for (let i = 0; i < lista.length; i += LOTE_IN) {
    lotes.push(lista.slice(i, i + LOTE_IN));
  }
  return lotes;
}

export function claveEnvioReactivacion(telefono: string): string {
  return `reactivacion:${telefono}`;
}

/** Lo que la reactivación lee de afuera: pedidos, envíos, bajas, chats y la calidad del número. */
@Injectable()
export class ReactivacionDatosService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly config: ConfigService,
  ) {}

  /** null si no se pudo leer (sin credenciales o Meta no respondió). */
  calidadNumero(): Promise<CalidadNumero | null> {
    const numeroId = this.config.get<string>('WHATSAPP_PHONE_NUMBER_ID');
    const token = this.config.get<string>('WHATSAPP_ACCESS_TOKEN');
    if (!numeroId || !token) return Promise.resolve(null);
    const version =
      this.config.get<string>('META_GRAPH_API_VERSION') ?? 'v21.0';
    return consultarCalidadNumero(version, numeroId, token);
  }

  /** Pedidos del sistema nuevo (sin cancelados) con el teléfono del cliente. */
  async pedidosConTelefono(): Promise<PedidoTelefono[]> {
    const db = this.supabase.getClient();
    const filas = await todas<FilaPedidoTel>((desde, hasta) =>
      db
        .from('pedidos')
        .select('id, created_at, clientes(telefono)')
        .neq('estado', 'cancelado')
        .not('cliente_id', 'is', null)
        .order('created_at')
        .range(desde, hasta)
        .returns<FilaPedidoTel[]>(),
    );
    return filas
      .map((p) => ({
        id: p.id,
        fecha: new Date(p.created_at),
        telefono10: telefono10(p.clientes?.telefono),
      }))
      .filter((p) => p.telefono10.length > 0);
  }

  async ventasDe(pedidoIds: string[]): Promise<number> {
    let total = 0;
    for (const lote of enLotes(pedidoIds)) {
      const { data, error } = await this.supabase
        .getClient()
        .from('pedidos')
        .select('total')
        .in('id', lote)
        .neq('estado', 'cancelado')
        .returns<{ total: number | string }[]>();
      if (error) throw errorDeBase(error);
      total += (data ?? []).reduce((s, p) => s + Number(p.total), 0);
    }
    return total;
  }

  async envios(
    telefonos: string[],
  ): Promise<Map<string, FilaEnvioReactivacion>> {
    const envios = new Map<string, FilaEnvioReactivacion>();
    for (const lote of enLotes(telefonos.map(claveEnvioReactivacion))) {
      const { data, error } = await this.supabase
        .getClient()
        .from('envios_plantilla')
        .select('clave, leido_en, fallo_codigo')
        .in('clave', lote)
        .returns<FilaEnvioReactivacion[]>();
      if (error) throw errorDeBase(error);
      for (const e of data ?? []) envios.set(e.clave, e);
    }
    return envios;
  }

  async bajas(telefonos: string[]): Promise<Set<string>> {
    const bajas = new Set<string>();
    for (const lote of enLotes(telefonos)) {
      const { data, error } = await this.supabase
        .getClient()
        .from('contactos_sin_promociones')
        .select('telefono')
        .in('telefono', lote)
        .returns<{ telefono: string }[]>();
      if (error) throw errorDeBase(error);
      for (const b of data ?? []) bajas.add(b.telefono);
    }
    return bajas;
  }

  /** Última vez que el contacto le escribió al bot (wa_id → ms). */
  async interacciones(telefonos: string[]): Promise<Map<string, number>> {
    const ultimas = new Map<string, number>();
    for (const lote of enLotes(telefonos)) {
      const { data, error } = await this.supabase
        .getClient()
        .from('conversaciones_bot')
        .select('identificador_externo, ultima_interaccion')
        .eq('canal', 'whatsapp')
        .in('identificador_externo', lote)
        .returns<
          { identificador_externo: string; ultima_interaccion: string | null }[]
        >();
      if (error) throw errorDeBase(error);
      for (const c of data ?? []) {
        if (c.ultima_interaccion) {
          ultimas.set(
            c.identificador_externo,
            Date.parse(c.ultima_interaccion),
          );
        }
      }
    }
    return ultimas;
  }
}
