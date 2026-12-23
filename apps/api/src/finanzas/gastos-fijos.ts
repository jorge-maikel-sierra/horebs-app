import { randomUUID } from 'node:crypto';
import { BadRequestException } from '@nestjs/common';
import { fechasEntre } from '../marketing/marketing-economia';
import {
  numero,
  texto,
  validarObjeto,
  type Esquema,
} from '../common/validacion';
import type { GastoFijo, GastosFijosPeriodoDto } from './finanzas.tipos';

/** Clave de `configuracion` donde vive la lista (JSON). */
export const CLAVE_GASTOS_FIJOS = 'gastos_fijos';

/** Confirmados por el dueño el 18 dic 2026 (gas y luz son el promedio mensual; el internet del celular se sumó después). */
const ARRIENDO_MENSUAL = 900000;
const GAS_MENSUAL = 180000;
const LUZ_MENSUAL = 700000;
const INTERNET_CELULAR_MENSUAL = 70000;
const MONTO_MAX = 1_000_000_000;

/** Lo que se muestra mientras el dueño no haya guardado su propia lista. */
export const GASTOS_FIJOS_INICIALES: GastoFijo[] = [
  { id: 'arriendo', nombre: 'Arriendo', monto_mensual: ARRIENDO_MENSUAL },
  { id: 'gas', nombre: 'Gas', monto_mensual: GAS_MENSUAL },
  { id: 'luz', nombre: 'Luz', monto_mensual: LUZ_MENSUAL },
  {
    id: 'internet-celular',
    nombre: 'Internet del celular',
    monto_mensual: INTERNET_CELULAR_MENSUAL,
  },
];

export const ESQUEMA_GASTO_FIJO: Esquema = {
  id: (v) => (v === undefined ? null : texto({ max: 60 })(v)),
  nombre: texto({ max: 80 }),
  monto_mensual: numero({ min: 0, max: MONTO_MAX }),
};

/** Lo guardado en `configuracion`; si falta o está dañado, la lista inicial. */
export function leerGastosFijos(crudo: string | null): GastoFijo[] {
  if (!crudo) return GASTOS_FIJOS_INICIALES;
  try {
    const lista: unknown = JSON.parse(crudo);
    if (!Array.isArray(lista)) return GASTOS_FIJOS_INICIALES;
    return lista.filter(
      (g): g is GastoFijo => validarObjeto(ESQUEMA_GASTO_FIJO, g).length === 0,
    );
  } catch {
    return GASTOS_FIJOS_INICIALES;
  }
}

/** Valida la lista que llega del panel (arreglo anidado: línea por línea). */
export function validarGastosFijos(entrada: unknown): GastoFijo[] {
  if (!Array.isArray(entrada)) {
    throw new BadRequestException('"gastos" debe ser una lista.');
  }
  return entrada.map((g: unknown, i) => {
    const errores = validarObjeto(ESQUEMA_GASTO_FIJO, g);
    if (errores.length > 0) {
      throw new BadRequestException({
        message: `Gasto ${i + 1}: ${errores.map((e) => e.mensaje).join(' ')}`,
        errores,
      });
    }
    const fila = g as { id?: string; nombre: string; monto_mensual: number };
    return {
      id: fila.id ?? randomUUID(),
      nombre: fila.nombre.trim(),
      monto_mensual: fila.monto_mensual,
    };
  });
}

function diasDelMes(anio: number, mes: number): number {
  return new Date(Date.UTC(anio, mes, 0)).getUTCDate();
}

/** Los meses que toca el rango, con cuántos días del rango caen en cada uno. */
function diasPorMes(desde: string, hasta: string): Map<string, number> {
  const porMes = new Map<string, number>();
  for (const f of fechasEntre(desde, hasta)) {
    const clave = f.slice(0, 'AAAA-MM'.length);
    porMes.set(clave, (porMes.get(clave) ?? 0) + 1);
  }
  return porMes;
}

function fraccionPorDias(porMes: Map<string, number>): number {
  let fraccion = 0;
  for (const [clave, dias] of porMes) {
    const [anio, mes] = clave.split('-').map(Number);
    fraccion += dias / diasDelMes(anio, mes);
  }
  return fraccion;
}

/**
 * Un gasto fijo se paga entero aunque el mes no haya terminado: si el rango
 * arranca el día 1 (este mes, mes pasado, el año…) cada mes cuenta completo.
 * Un rango suelto (los últimos 7 días) reparte el mensual por sus días.
 */
export function gastosFijosDelRango(
  gastos: GastoFijo[],
  desde: string,
  hasta: string,
): GastosFijosPeriodoDto {
  const porMes = diasPorMes(desde, hasta);
  const modo = desde.split('-')[2] === '01' ? 'mes_completo' : 'por_dias';
  const fraccion =
    modo === 'mes_completo' ? porMes.size : fraccionPorDias(porMes);
  const items = gastos.map((g) => ({
    ...g,
    monto_periodo: Math.round(g.monto_mensual * fraccion),
  }));
  return { modo, items, total: items.reduce((s, g) => s + g.monto_periodo, 0) };
}
