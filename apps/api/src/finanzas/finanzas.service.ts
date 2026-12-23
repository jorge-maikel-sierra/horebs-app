import { Injectable } from '@nestjs/common';
import { errorDeBase } from '../common/error-de-base';
import { fechaBogota } from '../common/horario';
import { LARGO_MES } from '../common/tiempo';
import { resolverRango } from '../informes/informes-fechas';
import { armarEconomia } from '../marketing/marketing-economia';
import { MarketingDatosService } from '../marketing/marketing-datos.service';
import { SupabaseService } from '../supabase/supabase.service';
import type {
  FilaAsistenciaCosto,
  GastoFijo,
  ResultadoTotalDto,
} from './finanzas.tipos';
import {
  CLAVE_GASTOS_FIJOS,
  gastosFijosDelRango,
  leerGastosFijos,
  validarGastosFijos,
} from './gastos-fijos';
import {
  armarResultadoTotal,
  costoDeInsumos,
  costoNomina,
} from './resultado-total';

const LOTE = 1000;

@Injectable()
export class FinanzasService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly datos: MarketingDatosService,
  ) {}

  async obtenerGastosFijos(): Promise<GastoFijo[]> {
    const { data, error } = await this.supabase
      .getClient()
      .from('configuracion')
      .select('valor')
      .eq('clave', CLAVE_GASTOS_FIJOS)
      .maybeSingle<{ valor: string | null }>();
    if (error) throw errorDeBase(error);
    return leerGastosFijos(data?.valor ?? null);
  }

  /** Reemplaza la lista completa (PUT idempotente). */
  async guardarGastosFijos(entrada: unknown): Promise<GastoFijo[]> {
    const gastos = validarGastosFijos(entrada);
    const { error } = await this.supabase
      .getClient()
      .from('configuracion')
      .upsert(
        {
          clave: CLAVE_GASTOS_FIJOS,
          valor: JSON.stringify(gastos),
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'clave' },
      );
    if (error) throw errorDeBase(error);
    return gastos;
  }

  /** Sin fechas: el mes en curso (hora de Bogotá), porque los gastos fijos son mensuales. */
  async resultado(desde?: string, hasta?: string): Promise<ResultadoTotalDto> {
    const hoy = fechaBogota(new Date());
    const rango = resolverRango(
      desde ?? `${hoy.slice(0, LARGO_MES)}-01`,
      hasta ?? hoy,
    );
    const [pedidos, nomina, publicidad, gastos] = await Promise.all([
      this.datos.pedidosDelRango(rango.desdeISO, rango.hastaISO),
      this.nomina(rango.desde, rango.hasta),
      this.publicidad(rango.desde, rango.hasta),
      this.obtenerGastosFijos(),
    ]);
    return armarResultadoTotal({
      rango: { desde: rango.desde, hasta: rango.hasta },
      economia: armarEconomia(pedidos),
      insumos: costoDeInsumos(pedidos),
      nomina,
      publicidad,
      gastosFijos: gastosFijosDelRango(gastos, rango.desde, rango.hasta),
    });
  }

  private async nomina(desde: string, hasta: string): Promise<number> {
    const filas: FilaAsistenciaCosto[] = [];
    for (let d = 0; ; d += LOTE) {
      const { data, error } = await this.supabase
        .getClient()
        .from('asistencia_nomina')
        .select('nomina_semanas(monto_base, dias_esperados)')
        .eq('trabajo', true)
        .gte('fecha', desde)
        .lte('fecha', hasta)
        .order('id')
        .range(d, d + LOTE - 1)
        .returns<FilaAsistenciaCosto[]>();
      if (error) throw errorDeBase(error);
      filas.push(...(data ?? []));
      if (!data || data.length < LOTE) return costoNomina(filas);
    }
  }

  /** Gasto en anuncios de Meta; el de Google Ads no está en esta cuenta. */
  private async publicidad(desde: string, hasta: string): Promise<number> {
    let total = 0;
    for (let d = 0; ; d += LOTE) {
      const { data, error } = await this.supabase
        .getClient()
        .from('anuncios_meta_diario')
        .select('gasto')
        .gte('fecha', desde)
        .lte('fecha', hasta)
        .order('anuncio_id')
        .order('fecha')
        .range(d, d + LOTE - 1)
        .returns<{ gasto: number | string }[]>();
      if (error) throw errorDeBase(error);
      total += (data ?? []).reduce((s, f) => s + Number(f.gasto), 0);
      if (!data || data.length < LOTE) return Math.round(total);
    }
  }
}
