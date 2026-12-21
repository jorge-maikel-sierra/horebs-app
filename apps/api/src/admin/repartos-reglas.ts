import { mitadDe } from '../common/metodos-pago';
import type { FilaPedidoAdmin } from './pedidos-admin.tipos';

export type EstadoReparto = 'en_camino' | 'entregado';

/** `pendiente`: no es efectivo y el pago no ha entrado; se confirma con la caja. */
export type CobroReparto = 'efectivo' | 'pagado' | 'pendiente';

/** El domicilio como lo necesita quien lo lleva. */
export interface RepartoDto {
  id: string;
  cliente: string;
  telefono: string | null;
  direccion: string;
  estado: string;
  /** El paso que el domiciliario puede marcar ahora, o null si no le toca. */
  siguiente: EstadoReparto | null;
  metodo_pago: string;
  cobro: CobroReparto;
  /** Lo que el domiciliario recibe en efectivo (en un pago mixto, solo esa parte). */
  a_cobrar: number;
  total: number;
  notas: string | null;
  created_at: string;
  programado_para: string | null;
  items: {
    producto_nombre: string;
    variante_nombre: string;
    cantidad: number;
  }[];
}

/** La fila que devuelve `REPARTO_SELECT`. */
export type FilaReparto = Pick<
  FilaPedidoAdmin,
  | 'id'
  | 'estado'
  | 'direccion_entrega'
  | 'metodo_pago'
  | 'pago_efectivo'
  | 'pago_transferencia'
  | 'pago_estado'
  | 'total'
  | 'notas'
  | 'created_at'
  | 'programado_para'
  | 'items_pedido'
> & {
  clientes: {
    nombre: string;
    apellido: string | null;
    telefono: string | null;
    direccion: string | null;
  } | null;
};

export const REPARTO_SELECT =
  'id, estado, direccion_entrega, metodo_pago, pago_efectivo, pago_transferencia, pago_estado, total, notas, created_at, programado_para, clientes(nombre, apellido, telefono, direccion), items_pedido(variante_id, nombre_personalizado, cantidad, precio_unitario, variantes_producto!items_pedido_variante_id_fkey(nombre, productos(nombre)))';

const SIN_PAGAR = new Set(['pendiente', 'rechazado', 'vencido']);

export function cobroDe(
  p: Pick<FilaReparto, 'metodo_pago' | 'pago_estado'>,
): CobroReparto {
  if (p.pago_estado === 'pagado') return 'pagado';
  if (p.metodo_pago === 'efectivo' || p.metodo_pago === 'mixto') {
    return 'efectivo';
  }
  return SIN_PAGAR.has(p.pago_estado ?? '') ? 'pendiente' : 'pagado';
}

export function siguienteEstado(estado: string): EstadoReparto | null {
  if (estado === 'confirmado' || estado === 'en_preparacion') {
    return 'en_camino';
  }
  return estado === 'en_camino' ? 'entregado' : null;
}

function itemsDe(p: FilaReparto): RepartoDto['items'] {
  return (p.items_pedido ?? []).map((i) => ({
    producto_nombre:
      i.variantes_producto?.productos?.nombre ?? i.nombre_personalizado ?? '',
    variante_nombre: i.variantes_producto?.nombre ?? '',
    cantidad: i.cantidad,
  }));
}

/** Lo que recibe el domiciliario en efectivo: en un pago mixto, solo esa parte. */
function efectivoACobrar(
  p: Pick<FilaReparto, 'metodo_pago' | 'pago_efectivo' | 'total'>,
): number {
  return p.metodo_pago === 'mixto'
    ? (p.pago_efectivo ?? mitadDe(p.total))
    : p.total;
}

export function mapReparto(p: FilaReparto): RepartoDto {
  return {
    id: p.id,
    cliente: [p.clientes?.nombre, p.clientes?.apellido]
      .filter(Boolean)
      .join(' '),
    telefono: p.clientes?.telefono ?? null,
    direccion: p.direccion_entrega ?? p.clientes?.direccion ?? '',
    estado: p.estado,
    siguiente: siguienteEstado(p.estado),
    metodo_pago: p.metodo_pago,
    cobro: cobroDe(p),
    a_cobrar: efectivoACobrar(p),
    total: p.total,
    notas: p.notas ?? null,
    created_at: p.created_at,
    programado_para: p.programado_para ?? null,
    items: itemsDe(p),
  };
}
