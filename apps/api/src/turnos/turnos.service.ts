import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import type { SupabaseClient } from '@supabase/supabase-js';
import { errorDeBase } from '../common/error-de-base';
import { COSTO_DOMICILIO_DEFAULT } from '../common/costos';
import { estadoVencimiento, type EstadoVencimiento } from './turno-reglas';
import {
  ESTADOS_FUERA_DEL_TURNO,
  filtroRangoTurno,
  cajaEsperada,
  sumarVentas,
  type PedidoDelTurno,
  type ResumenVentasDto,
} from './resumen-ventas';

export type { ResumenVentasDto } from './resumen-ventas';

export interface TurnoDto {
  id: string;
  abierto_por: string;
  monto_inicial: number;
  abierto_en: string;
  cerrado_por: string | null;
  cerrado_en: string | null;
  monto_final_contado: number | null;
  notas_cierre: string | null;
  estado: 'abierto' | 'cerrado';
}

export interface TurnoActualDto extends EstadoVencimiento {
  turno: TurnoDto | null;
  resumen: ResumenVentasDto | null;
  monto_esperado_efectivo: number | null;
}

/** Body de `PATCH /turnos/actual` al cerrar: ambos campos son opcionales. */
export interface CierreTurnoInput {
  monto_final_contado?: number;
  notas_cierre?: string;
}

export interface TurnoCerradoDto extends TurnoDto {
  resumen: ResumenVentasDto;
  monto_esperado_efectivo: number;
  diferencia_caja: number | null;
}

/** Una fila del historial de cierres de caja. */
export interface CierreHistorialDto {
  id: string;
  abierto_en: string;
  cerrado_en: string;
  monto_inicial: number;
  monto_final_contado: number | null;
  monto_esperado_efectivo: number;
  diferencia_caja: number | null;
}

const CIERRES_POR_DEFECTO = 10;

const CLAVE_PAGO_DOMICILIARIO = 'pago_domiciliario';

const TURNO_SELECT =
  'id, abierto_por, monto_inicial, abierto_en, cerrado_por, cerrado_en, monto_final_contado, notas_cierre, estado';

/**
 * El turno delimita un rango de tiempo sobre un único mostrador físico
 * (nunca hay dos turnos "abierto" a la vez, ver índice único en la
 * migración). Por eso el resumen de ventas se calcula por rango de
 * fecha, sin enlazar cada pedido a su turno. Entran todos los canales, no
 * solo la caja: la plata de los pedidos del bot y la web (efectivo del
 * domiciliario, transferencias a la misma cuenta) también se cuadra en el
 * cierre (el 9 dic 2026 quedaron por fuera $55.000).
 */
function esMontoValido(monto: unknown): monto is number {
  return typeof monto === 'number' && Number.isFinite(monto) && monto >= 0;
}

@Injectable()
export class TurnosService {
  constructor(private readonly supabase: SupabaseService) {}

  async obtenerActual(): Promise<TurnoActualDto> {
    const client = this.supabase.getClient();
    const turno = await this.buscarTurnoAbierto(client);
    if (!turno) {
      return {
        turno: null,
        resumen: null,
        monto_esperado_efectivo: null,
        vencido: false,
        dias_abierto: 0,
      };
    }

    const resumen = await this.calcularResumen(client, turno.abierto_en, null);
    return {
      turno,
      resumen,
      monto_esperado_efectivo: cajaEsperada(turno.monto_inicial, resumen),
      ...estadoVencimiento(turno.abierto_en, new Date()),
    };
  }

  /** Últimos cierres, el más reciente primero; el esperado se recalcula con el rango de cada turno. */
  async listarCierres(
    limite = CIERRES_POR_DEFECTO,
  ): Promise<CierreHistorialDto[]> {
    const client = this.supabase.getClient();
    const { data, error } = await client
      .from('turnos')
      .select(TURNO_SELECT)
      .eq('estado', 'cerrado')
      .order('cerrado_en', { ascending: false })
      .limit(limite)
      .returns<TurnoDto[]>();
    if (error) throw errorDeBase(error);
    return Promise.all(
      (data ?? []).map(async (t) => {
        const resumen = await this.calcularResumen(
          client,
          t.abierto_en,
          t.cerrado_en,
        );
        const esperado = cajaEsperada(t.monto_inicial, resumen);
        return {
          id: t.id,
          abierto_en: t.abierto_en,
          cerrado_en: t.cerrado_en ?? t.abierto_en,
          monto_inicial: t.monto_inicial,
          monto_final_contado: t.monto_final_contado,
          monto_esperado_efectivo: esperado,
          diferencia_caja:
            t.monto_final_contado === null
              ? null
              : t.monto_final_contado - esperado,
        };
      }),
    );
  }

  async abrir(montoInicial: number, usuarioId: string): Promise<TurnoDto> {
    if (!esMontoValido(montoInicial)) {
      throw new BadRequestException('El monto inicial en caja no es válido.');
    }

    const client = this.supabase.getClient();
    const yaAbierto = await this.buscarTurnoAbierto(client);
    if (yaAbierto) {
      throw new ConflictException(
        'Ya hay un turno abierto. Cerralo antes de abrir uno nuevo.',
      );
    }

    const { data, error } = await client
      .from('turnos')
      .insert({ abierto_por: usuarioId, monto_inicial: montoInicial })
      .select(TURNO_SELECT)
      .single();
    if (error) throw errorDeBase(error);
    return data;
  }

  async cerrar(
    usuarioId: string,
    montoFinalContado: number | undefined,
    notasCierre: string | undefined,
  ): Promise<TurnoCerradoDto> {
    if (montoFinalContado !== undefined && !esMontoValido(montoFinalContado)) {
      throw new BadRequestException('El monto contado no es válido.');
    }

    const client = this.supabase.getClient();
    const turno = await this.buscarTurnoAbierto(client);
    if (!turno)
      throw new NotFoundException('No hay un turno abierto para cerrar.');

    const cerradoEn = new Date().toISOString();
    const resumen = await this.calcularResumen(
      client,
      turno.abierto_en,
      cerradoEn,
    );

    const { data: actualizado, error } = await client
      .from('turnos')
      .update({
        estado: 'cerrado',
        cerrado_por: usuarioId,
        cerrado_en: cerradoEn,
        monto_final_contado: montoFinalContado ?? null,
        notas_cierre: notasCierre?.trim() || null,
        total_efectivo: resumen.total_efectivo,
        total_transferencia: resumen.total_transferencia,
        total_tarjeta: resumen.total_tarjeta,
        total_ventas: resumen.total_ventas,
        cantidad_ventas: resumen.cantidad_ventas,
      })
      .eq('id', turno.id)
      .select(TURNO_SELECT)
      .single();
    if (error) throw errorDeBase(error);

    const montoEsperadoEfectivo = cajaEsperada(turno.monto_inicial, resumen);
    return {
      ...actualizado,
      resumen,
      monto_esperado_efectivo: montoEsperadoEfectivo,
      diferencia_caja:
        montoFinalContado !== undefined
          ? montoFinalContado - montoEsperadoEfectivo
          : null,
    };
  }

  private async buscarTurnoAbierto(
    client: SupabaseClient,
  ): Promise<TurnoDto | null> {
    const { data, error } = await client
      .from('turnos')
      .select(TURNO_SELECT)
      .eq('estado', 'abierto')
      .maybeSingle();
    if (error) throw errorDeBase(error);
    return data;
  }

  private async calcularResumen(
    client: SupabaseClient,
    desde: string,
    hasta: string | null,
  ): Promise<ResumenVentasDto> {
    const { data, error } = await client
      .from('pedidos')
      .select(
        'canal, modalidad, metodo_pago, pago_efectivo, pago_transferencia, total, costo_domicilio, pago_estado',
      )
      .not('estado', 'in', `(${ESTADOS_FUERA_DEL_TURNO.join(',')})`)
      .or(filtroRangoTurno(desde, hasta))
      .returns<PedidoDelTurno[]>();
    if (error) throw errorDeBase(error);
    return sumarVentas(data ?? [], await this.pagoPorDomicilio(client));
  }

  /**
   * Lo que se lleva el domiciliario por cada domicilio cobrado en efectivo.
   * Editable en `configuracion.pago_domiciliario` (0 lo apaga); sin fila vale
   * el costo del domicilio.
   */
  private async pagoPorDomicilio(client: SupabaseClient): Promise<number> {
    const { data, error } = await client
      .from('configuracion')
      .select('valor')
      .eq('clave', CLAVE_PAGO_DOMICILIARIO)
      .maybeSingle<{ valor: string | null }>();
    if (error) throw errorDeBase(error);
    const valor = Number(data?.valor);
    return data?.valor && Number.isFinite(valor) && valor >= 0
      ? valor
      : COSTO_DOMICILIO_DEFAULT;
  }
}
