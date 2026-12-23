import { cajaDeVariante, type FilaVarianteEmpaque } from './empaque';

/**
 * Costo de producto calculado de punta a punta (insumo → subreceta → receta →
 * variante vendida). Lo puro vive aquí para probarlo sin Nest; el service solo
 * lee y escribe.
 */
export interface InsumoCosto {
  id: string;
  nombre: string;
  costo_unitario_g: number | string | null;
}

export interface SubrecetaCosto {
  id: string;
  rendimiento_g: number | string | null;
  subreceta_componentes: {
    insumo_id: string;
    cantidad_necesaria_g: number | string;
  }[];
}

export interface RecetaCosto {
  id: string;
  nombre: string;
  variante_id: string | null;
  activa: boolean;
  receta_componentes: {
    tipo_componente: 'insumo' | 'subreceta';
    insumo_id: string | null;
    subreceta_id: string | null;
    cantidad_necesaria_g: number | string;
  }[];
}

export interface CostoVariante {
  variante_id: string;
  receta_id: string;
  costo: number;
}

export interface ResultadoCostos {
  subrecetas: Map<string, number>;
  recetas: Map<string, number>;
  /** Solo recetas activas con TODO su costo cargado: una a medias no pisa el costo vigente. */
  variantes: CostoVariante[];
  incompletas: { receta_id: string; nombre: string }[];
}

interface EntradaCostos {
  insumos: InsumoCosto[];
  subrecetas: SubrecetaCosto[];
  recetas: RecetaCosto[];
  variantes: FilaVarianteEmpaque[];
}

const DECIMALES_RECETA = 100;

function redondear(valor: number): number {
  return Math.round(valor * DECIMALES_RECETA) / DECIMALES_RECETA;
}

function costoDeInsumo(insumo: InsumoCosto | undefined): number {
  return Number(insumo?.costo_unitario_g ?? 0);
}

function costosDeSubrecetas(
  subrecetas: SubrecetaCosto[],
  insumos: Map<string, InsumoCosto>,
): Map<string, number> {
  const costos = new Map<string, number>();
  for (const s of subrecetas) {
    const total = s.subreceta_componentes.reduce(
      (acc, c) =>
        acc +
        Number(c.cantidad_necesaria_g) *
          costoDeInsumo(insumos.get(c.insumo_id)),
      0,
    );
    costos.set(s.id, redondear(total));
  }
  return costos;
}

interface CostoDeReceta {
  total: number;
  completa: boolean;
}

function costoDeReceta(
  receta: RecetaCosto,
  insumos: Map<string, InsumoCosto>,
  subrecetas: Map<string, SubrecetaCosto>,
  costosSub: Map<string, number>,
): CostoDeReceta {
  let total = 0;
  let completa = receta.receta_componentes.length > 0;
  for (const c of receta.receta_componentes) {
    const cantidad = Number(c.cantidad_necesaria_g);
    const porGramo =
      c.tipo_componente === 'insumo'
        ? costoDeInsumo(insumos.get(c.insumo_id ?? ''))
        : costoPorGramoSub(subrecetas.get(c.subreceta_id ?? ''), costosSub);
    if (porGramo <= 0) completa = false;
    total += cantidad * porGramo;
  }
  return { total, completa };
}

function costoPorGramoSub(
  sub: SubrecetaCosto | undefined,
  costosSub: Map<string, number>,
): number {
  const rendimiento = Number(sub?.rendimiento_g ?? 0);
  if (!sub || rendimiento <= 0) return 0;
  return (costosSub.get(sub.id) ?? 0) / rendimiento;
}

/** El costo de la caja de la variante: 0 si no lleva caja, null si la lleva y no tiene costo. */
function costoCaja(
  variante: FilaVarianteEmpaque | undefined,
  insumosPorNombre: Map<string, InsumoCosto>,
): number | null {
  const nombre = variante ? cajaDeVariante(variante) : null;
  if (!nombre) return 0;
  const costo = costoDeInsumo(insumosPorNombre.get(nombre));
  return costo > 0 ? costo : null;
}

export function calcularCostos(entrada: EntradaCostos): ResultadoCostos {
  const insumos = new Map(entrada.insumos.map((i) => [i.id, i]));
  const porNombre = new Map(entrada.insumos.map((i) => [i.nombre, i]));
  const subrecetas = new Map(entrada.subrecetas.map((s) => [s.id, s]));
  const variantes = new Map(entrada.variantes.map((v) => [v.id, v]));
  const costosSub = costosDeSubrecetas(entrada.subrecetas, insumos);

  const resultado: ResultadoCostos = {
    subrecetas: costosSub,
    recetas: new Map(),
    variantes: [],
    incompletas: [],
  };
  const yaTienenCosto = new Set<string>();
  for (const r of entrada.recetas) {
    const { total, completa } = costoDeReceta(
      r,
      insumos,
      subrecetas,
      costosSub,
    );
    resultado.recetas.set(r.id, redondear(total));
    if (!r.activa || !r.variante_id) continue;
    const caja = costoCaja(variantes.get(r.variante_id), porNombre);
    if (!completa || caja === null) {
      resultado.incompletas.push({ receta_id: r.id, nombre: r.nombre });
    } else if (!yaTienenCosto.has(r.variante_id)) {
      yaTienenCosto.add(r.variante_id);
      resultado.variantes.push({
        variante_id: r.variante_id,
        receta_id: r.id,
        costo: Math.round(total + caja),
      });
    }
  }
  return resultado;
}
