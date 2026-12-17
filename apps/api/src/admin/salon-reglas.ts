import { BadRequestException } from '@nestjs/common';
import type {
  CrearVentaInput,
  FilaPedidoAdmin,
  ItemVentaInput,
} from './pedidos-admin.tipos';

/**
 * Lo que el mesero manda al tomar un pedido. No trae precio, descuento,
 * puntos ni cobro a propósito: eso lo decide el catálogo o la caja.
 */
export interface CrearPedidoSalonInput {
  mesa: string;
  cliente_nombre?: string;
  notas?: string;
  items: unknown[];
}

/** El pedido de una mesa, sin los datos personales del cliente. */
export interface PedidoSalonDto {
  id: string;
  mesa: string;
  cliente: string;
  estado: string;
  por_cobrar: boolean;
  /** Solo quien lo tomó, y solo mientras la cocina no ha empezado. */
  puede_cancelar: boolean;
  notas: string | null;
  total: number;
  created_at: string;
  items: {
    producto_nombre: string;
    variante_nombre: string;
    cantidad: number;
    precio_unitario: number;
  }[];
}

/** La fila que devuelve `PEDIDO_SALON_SELECT`. */
export type FilaPedidoSalon = Pick<
  FilaPedidoAdmin,
  'id' | 'estado' | 'mesa' | 'total' | 'notas' | 'created_at' | 'pago_estado'
> & {
  registrado_por: string | null;
  clientes: { nombre: string } | null;
  items_pedido: FilaPedidoAdmin['items_pedido'];
};

export const PEDIDO_SALON_SELECT =
  'id, mesa, estado, pago_estado, notas, total, created_at, registrado_por, clientes(nombre), items_pedido(variante_id, nombre_personalizado, cantidad, precio_unitario, variantes_producto!items_pedido_variante_id_fkey(nombre, productos(nombre)))';

const CLIENTE_SIN_NOMBRE = 'Cliente ocasional';
const CAMPOS_ITEM = new Set(['variante_id', 'variante_mitad_id', 'cantidad']);

function itemDeSalon(item: unknown): ItemVentaInput {
  if (typeof item !== 'object' || item === null) {
    throw new BadRequestException('Producto inválido.');
  }
  const linea = item as ItemVentaInput;
  const sobra = Object.keys(linea).find((c) => !CAMPOS_ITEM.has(c));
  if (sobra) {
    throw new BadRequestException(
      `El campo "${sobra}" no se admite en un pedido de mesa.`,
    );
  }
  if (typeof linea.variante_id !== 'string') {
    throw new BadRequestException('Cada producto debe ser del catálogo.');
  }
  return linea;
}

/** Un pedido de mesa es una venta en el local que va a cocina y se cobra en caja. */
export function ventaDeSalon(input: CrearPedidoSalonInput): CrearVentaInput {
  const mesa = input.mesa.trim();
  return {
    cliente: { nombre: input.cliente_nombre?.trim() || CLIENTE_SIN_NOMBRE },
    modalidad: 'local',
    mesa,
    // La cocina ve las notas, no la mesa: va escrita igual que desde la caja.
    notas: [`MESA ${mesa}`, input.notas?.trim()].filter(Boolean).join('\n'),
    metodo_pago: 'efectivo',
    estado: 'confirmado',
    origen: 'mostrador',
    por_cobrar: true,
    items: input.items.map(itemDeSalon),
  };
}

export function puedeCancelar(
  p: Pick<FilaPedidoSalon, 'estado' | 'pago_estado' | 'registrado_por'>,
  usuarioId: string,
): boolean {
  return (
    p.registrado_por === usuarioId &&
    p.estado === 'confirmado' &&
    p.pago_estado === 'pendiente'
  );
}

export function mapPedidoSalon(
  p: FilaPedidoSalon,
  usuarioId: string,
): PedidoSalonDto {
  return {
    id: p.id,
    mesa: p.mesa ?? '',
    cliente: p.clientes?.nombre ?? '',
    estado: p.estado,
    por_cobrar: p.pago_estado === 'pendiente',
    puede_cancelar: puedeCancelar(p, usuarioId),
    notas: p.notas ?? null,
    total: p.total,
    created_at: p.created_at,
    items: (p.items_pedido ?? []).map((i) => ({
      producto_nombre:
        i.variantes_producto?.productos?.nombre ?? i.nombre_personalizado ?? '',
      variante_nombre: i.variantes_producto?.nombre ?? '',
      cantidad: i.cantidad,
      precio_unitario: i.precio_unitario,
    })),
  };
}
