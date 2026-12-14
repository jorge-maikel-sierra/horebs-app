import { Injectable } from '@nestjs/common';
import { errorDeBase } from '../common/error-de-base';
import { SupabaseService } from '../supabase/supabase.service';
import { celularValido } from './marketing-clientes';
import type { PedidoEconomia } from './marketing-economia';
import type { FilaMovimientoPuntos, FilaResena } from './marketing-reputacion';
import type { PedidoMarketing } from './marketing.tipos';

/** PostgREST devuelve máximo 1000 filas por consulta. */
const LOTE = 1000;

interface FilaPedidoHistorial {
  total: number | string;
  clientes: { telefono: string | null } | null;
}
type FilaVivo = FilaPedidoHistorial & { created_at: string };
type FilaHistorico = Omit<FilaPedidoHistorial, 'clientes'> & {
  creado_en: string;
  historico_clientes: { telefono: string | null } | null;
};

type Pagina<T> = PromiseLike<{
  data: T[] | null;
  error: { message: string } | null;
}>;

async function todas<T>(
  pagina: (desde: number, hasta: number) => Pagina<T>,
): Promise<T[]> {
  const filas: T[] = [];
  for (let desde = 0; ; desde += LOTE) {
    const { data, error } = await pagina(desde, desde + LOTE - 1);
    if (error) throw errorDeBase(error);
    filas.push(...(data ?? []));
    if (!data || data.length < LOTE) return filas;
  }
}

/** Solo lee: las consultas que alimentan las métricas de marketing. */
@Injectable()
export class MarketingDatosService {
  constructor(private readonly supabase: SupabaseService) {}

  /** Todo el historial: la primera compra de alguien puede ser de hace años. */
  async historial(): Promise<PedidoMarketing[]> {
    const client = this.supabase.getClient();
    const [vivos, historicos] = await Promise.all([
      todas<FilaVivo>((d, h) =>
        client
          .from('pedidos')
          .select('total, created_at, clientes(telefono)')
          .neq('estado', 'cancelado')
          .order('id')
          .range(d, h)
          .returns<FilaVivo[]>(),
      ),
      todas<FilaHistorico>((d, h) =>
        client
          .from('historico_pedidos')
          .select('total, creado_en, historico_clientes(telefono)')
          .order('id')
          .range(d, h)
          .returns<FilaHistorico[]>(),
      ),
    ]);
    return [
      ...vivos.map((p) => ({
        celular: celularValido(p.clientes?.telefono ?? null),
        total: Number(p.total),
        creado_en: p.created_at,
      })),
      ...historicos.map((p) => ({
        celular: celularValido(p.historico_clientes?.telefono ?? null),
        total: Number(p.total),
        creado_en: p.creado_en,
      })),
    ];
  }

  pedidosDelRango(inicio: string, fin: string): Promise<PedidoEconomia[]> {
    return todas<PedidoEconomia>((d, h) =>
      this.supabase
        .getClient()
        .from('pedidos')
        .select(
          'total, estado, created_at, costo_domicilio, descuento_puntos, items_pedido(cantidad, subtotal, variantes_producto!items_pedido_variante_id_fkey(costo))',
        )
        .gte('created_at', inicio)
        .lte('created_at', fin)
        .order('id')
        .range(d, h)
        .returns<PedidoEconomia[]>(),
    );
  }

  resenas(): Promise<FilaResena[]> {
    return todas<FilaResena>((d, h) =>
      this.supabase
        .getClient()
        .from('resenas_google')
        .select('estrellas, creada_en, estado, respondida_en')
        .order('id')
        .range(d, h)
        .returns<FilaResena[]>(),
    );
  }

  movimientosPuntos(
    inicio: string,
    fin: string,
  ): Promise<FilaMovimientoPuntos[]> {
    return todas<FilaMovimientoPuntos>((d, h) =>
      this.supabase
        .getClient()
        .from('movimientos_puntos')
        .select('tipo, puntos')
        .gte('created_at', inicio)
        .lte('created_at', fin)
        .order('id')
        .range(d, h)
        .returns<FilaMovimientoPuntos[]>(),
    );
  }

  async clientesConPuntos(minimo: number): Promise<number> {
    const { count, error } = await this.supabase
      .getClient()
      .from('clientes')
      .select('id', { count: 'exact', head: true })
      .gte('puntos_actuales', minimo);
    if (error) throw errorDeBase(error);
    return count ?? 0;
  }
}
