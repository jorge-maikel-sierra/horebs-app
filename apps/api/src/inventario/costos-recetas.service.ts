import { Injectable, Logger } from '@nestjs/common';
import type { SupabaseClient } from '@supabase/supabase-js';
import { errorDeBase } from '../common/error-de-base';
import { SupabaseService } from '../supabase/supabase.service';
import {
  calcularCostos,
  type InsumoCosto,
  type RecetaCosto,
  type ResultadoCostos,
  type SubrecetaCosto,
} from './costos-recetas';
import type { FilaVarianteEmpaque } from './empaque';

export interface ResumenRecalculo {
  recetas_actualizadas: number;
  variantes_actualizadas: number;
  /** Recetas activas con un componente sin costo: su variante conserva el costo vigente. */
  recetas_incompletas: { receta_id: string; nombre: string }[];
}

type FilaSubreceta = SubrecetaCosto & { costo_calculado: number | string };
type FilaReceta = RecetaCosto & { costo_calculado: number | string };
type FilaVariante = FilaVarianteEmpaque & { costo: number | string | null };

const SELECT_VARIANTE =
  'id, nombre, costo, productos(nombre, categorias(nombre))';
const SELECT_SUBRECETA =
  'id, rendimiento_g, costo_calculado, subreceta_componentes(insumo_id, cantidad_necesaria_g)';
const SELECT_RECETA =
  'id, nombre, variante_id, activa, costo_calculado, receta_componentes(tipo_componente, insumo_id, subreceta_id, cantidad_necesaria_g)';

/**
 * Mantiene al día el costo de las recetas y de la variante que venden: marketing
 * y los informes leen `variantes_producto.costo`, así que cada cambio de un
 * insumo o una receta tiene que llegar hasta allí.
 */
@Injectable()
export class CostosRecetasService {
  private readonly logger = new Logger(CostosRecetasService.name);

  constructor(private readonly supabase: SupabaseService) {}

  async recalcular(): Promise<ResumenRecalculo> {
    const client = this.supabase.getClient();
    const [insumos, subrecetas, recetas, variantes] = await Promise.all([
      this.leer<InsumoCosto>(client, 'insumos', 'id, nombre, costo_unitario_g'),
      this.leer<FilaSubreceta>(client, 'subrecetas', SELECT_SUBRECETA),
      this.leer<FilaReceta>(client, 'recetas', SELECT_RECETA),
      this.leer<FilaVariante>(client, 'variantes_producto', SELECT_VARIANTE),
    ]);
    const costos = calcularCostos({ insumos, subrecetas, recetas, variantes });
    await this.escribir(client, costos, { subrecetas, recetas, variantes });
    return this.resumen(costos, { recetas, variantes });
  }

  /** Trabajo no crítico: no bloquea la respuesta de quien cambió el costo. */
  recalcularEnSegundoPlano(): void {
    this.recalcular().catch((err: Error) =>
      this.logger.error(`No se pudieron recalcular los costos: ${err.message}`),
    );
  }

  private async leer<T>(
    client: SupabaseClient,
    tabla: string,
    columnas: string,
  ): Promise<T[]> {
    const { data, error } = await client
      .from(tabla)
      .select(columnas)
      .returns<T[]>();
    if (error) throw errorDeBase(error);
    return data ?? [];
  }

  private async escribir(
    client: SupabaseClient,
    costos: ResultadoCostos,
    actuales: {
      subrecetas: FilaSubreceta[];
      recetas: FilaReceta[];
      variantes: FilaVariante[];
    },
  ): Promise<void> {
    const cambios = [
      ...cambiosDeTabla(
        'subrecetas',
        'costo_calculado',
        actuales.subrecetas,
        costos.subrecetas,
      ),
      ...cambiosDeTabla(
        'recetas',
        'costo_calculado',
        actuales.recetas,
        costos.recetas,
      ),
      ...cambiosDeVariantes(actuales.variantes, costos),
    ];
    const resultados = await Promise.all(
      cambios.map((c) =>
        client
          .from(c.tabla)
          .update({ [c.columna]: c.valor })
          .eq('id', c.id),
      ),
    );
    const fallo = resultados.find((r) => r.error);
    if (fallo?.error) throw errorDeBase(fallo.error);
  }

  private resumen(
    costos: ResultadoCostos,
    actuales: { recetas: FilaReceta[]; variantes: FilaVariante[] },
  ): ResumenRecalculo {
    return {
      recetas_actualizadas: cambiosDeTabla(
        'recetas',
        'costo_calculado',
        actuales.recetas,
        costos.recetas,
      ).length,
      variantes_actualizadas: cambiosDeVariantes(actuales.variantes, costos)
        .length,
      recetas_incompletas: costos.incompletas,
    };
  }
}

interface CambioDeCosto {
  tabla: string;
  columna: string;
  id: string;
  valor: number;
}

const TOLERANCIA = 0.005;

function cambiosDeTabla(
  tabla: string,
  columna: string,
  filas: { id: string; costo_calculado: number | string }[],
  nuevos: Map<string, number>,
): CambioDeCosto[] {
  return filas
    .filter(
      (f) =>
        Math.abs(Number(f.costo_calculado) - (nuevos.get(f.id) ?? 0)) >
        TOLERANCIA,
    )
    .map((f) => ({ tabla, columna, id: f.id, valor: nuevos.get(f.id) ?? 0 }));
}

function cambiosDeVariantes(
  filas: FilaVariante[],
  costos: ResultadoCostos,
): CambioDeCosto[] {
  const actual = new Map(
    filas.map((v) => [v.id, v.costo === null ? null : Number(v.costo)]),
  );
  return costos.variantes
    .filter((v) => actual.get(v.variante_id) !== v.costo)
    .map((v) => ({
      tabla: 'variantes_producto',
      columna: 'costo',
      id: v.variante_id,
      valor: v.costo,
    }));
}
