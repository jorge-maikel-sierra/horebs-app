import type { SupabaseClient } from '@supabase/supabase-js';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { errorDeBase } from '../common/error-de-base';
import { SupabaseService } from '../supabase/supabase.service';
import { CorreosDomiciliariosService } from './correos-domiciliarios.service';
import {
  agruparPorZona,
  elegirDomiciliario,
  separarBarrios,
  type GrupoSugerido,
  type PedidoParaAgrupar,
  type ZonaDomicilio,
} from './zonas-domicilio';

const COLUMNAS = 'id, nombre, barrios';
const ESTADOS_SIN_SALIR = ['pendiente', 'confirmado', 'en_preparacion'];
const ESTADOS_CERRADOS = ['entregado', 'cancelado'];

export interface GuardarZonaInput {
  nombre: string;
  /** Barrios separados por coma o salto de línea. */
  barrios?: string;
}

export interface SugerenciaDomicilioDto extends GrupoSugerido {
  /** Quién lleva menos domicilios en la calle; null si no hay activos. */
  domiciliario_id: string | null;
  domiciliario_nombre: string | null;
}

interface FilaPedidoZona {
  id: string;
  zona_id: string | null;
  direccion_entrega: string | null;
  created_at: string;
}

/** Zonas de domicilio (barrios cercanos) y la sugerencia de qué pedidos salen juntos. */
@Injectable()
export class ZonasDomicilioService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly correos: CorreosDomiciliariosService,
  ) {}

  async listar(): Promise<ZonaDomicilio[]> {
    const { data, error } = await this.tabla()
      .select(COLUMNAS)
      .order('nombre', { ascending: true })
      .returns<ZonaDomicilio[]>();
    if (error) throw errorDeBase(error);
    return data ?? [];
  }

  async crear(datos: GuardarZonaInput): Promise<ZonaDomicilio> {
    const { data, error } = await this.tabla()
      .insert(this.fila(datos))
      .select(COLUMNAS)
      .single<ZonaDomicilio>();
    if (error) throw errorDeBase(error);
    return data;
  }

  async editar(id: string, datos: GuardarZonaInput): Promise<ZonaDomicilio> {
    const { data, error } = await this.tabla()
      .update(this.fila(datos))
      .eq('id', id)
      .select(COLUMNAS)
      .maybeSingle<ZonaDomicilio>();
    if (error) throw errorDeBase(error);
    if (!data) throw new NotFoundException('Zona no encontrada.');
    return data;
  }

  async eliminar(id: string): Promise<void> {
    const { error } = await this.tabla().delete().eq('id', id);
    if (error) throw errorDeBase(error);
  }

  /** La caja fija (o quita, con null) la zona de un pedido. */
  async asignarAPedido(
    pedidoId: string,
    zonaId: string | null,
  ): Promise<{ id: string; zona_id: string | null }> {
    if (zonaId) await this.existe(zonaId);
    const { data, error } = await this.supabase
      .getClient()
      .from('pedidos')
      .update({ zona_id: zonaId })
      .eq('id', pedidoId)
      .eq('modalidad', 'domicilio')
      .select('id, zona_id')
      .maybeSingle<{ id: string; zona_id: string | null }>();
    if (error) throw errorDeBase(error);
    if (!data) throw new NotFoundException('Domicilio no encontrado.');
    return data;
  }

  async sugerencias(ahora = new Date()): Promise<SugerenciaDomicilioDto[]> {
    const zonas = await this.listar();
    if (zonas.length === 0) return [];
    const grupos = agruparPorZona(await this.sinAsignar(), zonas, ahora);
    const cargas = await this.cargasEnCalle();
    const activos = (await this.correos.listar())
      .filter((c) => c.activo)
      .map((c) => ({ id: c.id, nombre: c.nombre ?? c.correo }));
    return grupos.map((grupo) => {
      const elegido = elegirDomiciliario(activos, cargas);
      if (elegido) {
        const actual = cargas.get(elegido.nombre) ?? 0;
        cargas.set(elegido.nombre, actual + grupo.pedido_ids.length);
      }
      return {
        ...grupo,
        domiciliario_id: elegido?.id ?? null,
        domiciliario_nombre: elegido?.nombre ?? null,
      };
    });
  }

  private async sinAsignar(): Promise<PedidoParaAgrupar[]> {
    const { data, error } = await this.supabase
      .getClient()
      .from('pedidos')
      .select('id, zona_id, direccion_entrega, created_at')
      .eq('modalidad', 'domicilio')
      .is('domiciliario', null)
      .in('estado', ESTADOS_SIN_SALIR)
      .returns<FilaPedidoZona[]>();
    if (error) throw errorDeBase(error);
    return (data ?? []).map((p) => ({
      id: p.id,
      zona_id: p.zona_id,
      direccion: p.direccion_entrega,
      created_at: p.created_at,
    }));
  }

  /** Domicilios ya asignados que siguen sin entregarse, por nombre de domiciliario. */
  private async cargasEnCalle(): Promise<Map<string, number>> {
    const { data, error } = await this.supabase
      .getClient()
      .from('pedidos')
      .select('domiciliario')
      .eq('modalidad', 'domicilio')
      .not('domiciliario', 'is', null)
      .not('estado', 'in', `(${ESTADOS_CERRADOS.join(',')})`)
      .returns<{ domiciliario: string }[]>();
    if (error) throw errorDeBase(error);
    const cargas = new Map<string, number>();
    for (const { domiciliario } of data ?? []) {
      cargas.set(domiciliario, (cargas.get(domiciliario) ?? 0) + 1);
    }
    return cargas;
  }

  private async existe(id: string): Promise<void> {
    const { data, error } = await this.tabla()
      .select('id')
      .eq('id', id)
      .maybeSingle();
    if (error) throw errorDeBase(error);
    if (!data) throw new BadRequestException('Esa zona no existe.');
  }

  private fila(datos: GuardarZonaInput): { nombre: string; barrios: string[] } {
    return {
      nombre: datos.nombre.trim(),
      barrios: separarBarrios(datos.barrios ?? ''),
    };
  }

  private tabla(): ReturnType<SupabaseClient['from']> {
    return this.supabase.getClient().from('zonas_domicilio');
  }
}
