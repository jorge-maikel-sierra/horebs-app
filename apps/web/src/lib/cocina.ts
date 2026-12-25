export interface ItemCocina {
  cantidad: number;
  producto: string;
  variante: string;
  ingredientes: string[];
  es_adicional: boolean;
}

export interface PedidoCocina {
  id: string;
  numero: string;
  estado: string;
  modalidad: string;
  cliente: string;
  notas: string | null;
  created_at: string;
  programado_para: string | null;
  items: ItemCocina[];
}

export type Urgencia = 'tranquilo' | 'atento' | 'urgente';

export const MODALIDAD_COCINA: Record<string, string> = {
  domicilio: 'Domicilio',
  retiro: 'Para recoger',
  local: 'En el local',
};

const MS_POR_MINUTO = 60_000;
const MINUTOS_ATENTO = 10;
const MINUTOS_URGENTE = 20;
const MINUTOS_RESERVA_CERCA = 30;
const MINUTOS_POR_HORA = 60;

/** Pedido que la cocina todavía no empezó (el que llega y el que falta confirmar). */
export function esNuevo(p: Pick<PedidoCocina, 'estado'>): boolean {
  return p.estado === 'pendiente' || p.estado === 'confirmado';
}

export function minutosDesde(iso: string, ahora: number): number {
  return Math.max(0, Math.floor((ahora - new Date(iso).getTime()) / MS_POR_MINUTO));
}

/**
 * Qué tan apurado está un pedido. Una reserva no corre hasta que se acerca su
 * hora; uno normal corre desde que llegó.
 */
export function urgenciaDe(p: PedidoCocina, ahora: number): Urgencia {
  if (p.programado_para) {
    const faltan = (new Date(p.programado_para).getTime() - ahora) / MS_POR_MINUTO;
    if (faltan < 0) return 'urgente';
    return faltan <= MINUTOS_RESERVA_CERCA ? 'atento' : 'tranquilo';
  }
  const espera = minutosDesde(p.created_at, ahora);
  if (espera >= MINUTOS_URGENTE) return 'urgente';
  return espera >= MINUTOS_ATENTO ? 'atento' : 'tranquilo';
}

/** "5 min", "1 h 10 min": el tiempo que lleva esperando. */
export function textoEspera(minutos: number): string {
  if (minutos < MINUTOS_POR_HORA) return `${minutos} min`;
  const horas = Math.floor(minutos / MINUTOS_POR_HORA);
  const resto = minutos % MINUTOS_POR_HORA;
  return resto === 0 ? `${horas} h` : `${horas} h ${resto} min`;
}

/** "6:30 p. m." en hora de Bogotá. */
export function horaBogota(iso: string): string {
  return new Intl.DateTimeFormat('es-CO', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'America/Bogota',
  }).format(new Date(iso));
}

/**
 * Lo que pasa al terminar: el domicilio sale con el repartidor y los demás se
 * le entregan al cliente. Es el mismo cambio que ya hace la pantalla de Pedidos.
 */
export function estadoAlTerminar(p: Pick<PedidoCocina, 'modalidad'>): string {
  return p.modalidad === 'domicilio' ? 'en_camino' : 'entregado';
}

export function textoAlTerminar(p: Pick<PedidoCocina, 'modalidad'>): string {
  return p.modalidad === 'domicilio'
    ? 'Listo · entregar al repartidor'
    : 'Listo · entregar al cliente';
}

/**
 * Orden de la fila: lo que ya está en el horno va arriba (el que pasa a
 * preparación sube por encima de los que aún no se empiezan) y, dentro de cada
 * grupo, primero lo que se pidió o se prometió antes.
 */
export function ordenarParaCocina(pedidos: PedidoCocina[]): PedidoCocina[] {
  const clave = (p: PedidoCocina) =>
    new Date(p.programado_para ?? p.created_at).getTime();
  return [...pedidos].sort(
    (a, b) =>
      Number(esNuevo(a)) - Number(esNuevo(b)) || clave(a) - clave(b),
  );
}
