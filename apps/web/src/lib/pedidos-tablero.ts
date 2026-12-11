/**
 * Columnas del tablero de pedidos. Usan los estados reales del pedido; no hay
 * un estado "listo" en la base, así que "Listos" son los domicilios que ya
 * salieron (en_camino). Recoger y mesa pasan de En preparación a Cerrados.
 */
export type ColumnaTablero = 'recibidos' | 'preparacion' | 'listos' | 'cerrados';

export const COLUMNAS_TABLERO: { id: ColumnaTablero; titulo: string }[] = [
  { id: 'recibidos', titulo: 'Recibidos' },
  { id: 'preparacion', titulo: 'En preparación' },
  { id: 'listos', titulo: 'Listos' },
  { id: 'cerrados', titulo: 'Cerrados' },
];

const ORDEN: Record<ColumnaTablero, number> = {
  recibidos: 0,
  preparacion: 1,
  listos: 2,
  cerrados: 3,
};

type PedidoMinimo = { estado: string; modalidad: string };

export function columnaDe(p: Pick<PedidoMinimo, 'estado'>): ColumnaTablero {
  switch (p.estado) {
    case 'en_preparacion':
      return 'preparacion';
    case 'en_camino':
      return 'listos';
    case 'entregado':
    case 'cancelado':
      return 'cerrados';
    default:
      return 'recibidos';
  }
}

export type DestinoArrastre =
  | { ok: true; estado: string }
  | { ok: false; motivo: string };

/**
 * A qué estado pasa un pedido al soltarlo en una columna. Solo se avanza:
 * un pedido cancelado o entregado no se mueve, y atrás no se devuelve.
 */
export function destinoArrastre(p: PedidoMinimo, destino: ColumnaTablero): DestinoArrastre {
  const origen = columnaDe(p);
  if (p.estado === 'cancelado' || p.estado === 'entregado') {
    return { ok: false, motivo: 'Este pedido ya está cerrado.' };
  }
  if (origen === destino) return { ok: false, motivo: '' };
  if (ORDEN[destino] < ORDEN[origen]) {
    return { ok: false, motivo: 'Los pedidos solo avanzan a la siguiente sección.' };
  }
  switch (destino) {
    case 'preparacion':
      return { ok: true, estado: 'en_preparacion' };
    case 'listos':
      return p.modalidad === 'domicilio'
        ? { ok: true, estado: 'en_camino' }
        : { ok: false, motivo: 'Recoger y mesa no pasan por Listos: se cierran directo al entregarlos.' };
    case 'cerrados':
      return { ok: true, estado: 'entregado' };
    default:
      return { ok: false, motivo: '' };
  }
}

/** "5 min", "2 h 10 min". */
export function tiempoTranscurrido(creado: string, ahora: number): string {
  const min = Math.max(0, Math.floor((ahora - new Date(creado).getTime()) / 60_000));
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  return `${h} h ${min % 60} min`;
}
