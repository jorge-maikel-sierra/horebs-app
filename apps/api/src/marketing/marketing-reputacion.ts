/** Reputación en Google y programa de puntos. Puro, sin Nest. */
import { MS_POR_HORA } from '../common/tiempo';
import { mediana, porcentaje, promedio, sumar } from './marketing-numeros';
import type { FidelidadDto, ReputacionDto } from './marketing.tipos';

export interface FilaResena {
  estrellas: number;
  creada_en: string;
  estado: string;
  respondida_en: string | null;
}

export interface FilaMovimientoPuntos {
  tipo: string;
  puntos: number;
}

/** De 3 estrellas para abajo la respuesta no se publica sola. */
const ESTRELLAS_NEGATIVA = 3;

const estrellas = (lista: FilaResena[]): number | null =>
  promedio(
    sumar(lista, (r) => r.estrellas),
    lista.length,
  );

export function armarReputacion(
  resenas: FilaResena[],
  periodo: { inicio: number; corte: number; pedidos: number },
): ReputacionDto {
  const nuevas = resenas.filter((r) => {
    const en = Date.parse(r.creada_en);
    return en >= periodo.inicio && en <= periodo.corte;
  });
  const demoras = nuevas.flatMap((r) =>
    r.respondida_en
      ? [(Date.parse(r.respondida_en) - Date.parse(r.creada_en)) / MS_POR_HORA]
      : [],
  );
  return {
    total: resenas.length,
    promedio: estrellas(resenas),
    nuevas: nuevas.length,
    promedio_nuevas: estrellas(nuevas),
    negativas_nuevas: nuevas.filter((r) => r.estrellas <= ESTRELLAS_NEGATIVA)
      .length,
    respondidas_pct: porcentaje(
      resenas.filter((r) => r.estado === 'respondida').length,
      resenas.length,
    ),
    horas_respuesta_mediana: mediana(demoras),
    nuevas_por_100_pedidos: porcentaje(nuevas.length, periodo.pedidos),
  };
}

export function armarFidelidad(
  movimientos: FilaMovimientoPuntos[],
  saldo: { minimo_canje: number; clientes_con_saldo_canjeable: number },
): FidelidadDto {
  const total = (tipo: string): number =>
    sumar(
      movimientos.filter((m) => m.tipo === tipo),
      (m) => Math.abs(m.puntos),
    );
  const ganados = total('ganado');
  const canjeados = total('canjeado');
  return {
    puntos_ganados: ganados,
    puntos_canjeados: canjeados,
    canje_pct: porcentaje(canjeados, ganados),
    ...saldo,
  };
}
