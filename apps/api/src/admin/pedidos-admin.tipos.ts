import type { MetodoPago } from '../common/metodos-pago';

/**
 * A diferencia del carrito público (calcularItems, precio 100% desde la
 * base), el POS es un mostrador operado por personal autenticado — acá
 * sí se confía en el precio que manda el cliente cuando lo manda, para
 * poder cobrar bordes, adicionales u otros ajustes puntuales.
 */
export interface ItemVentaInput {
  variante_id?: string;
  /** Pizza mitad y mitad: la variante de la otra mitad (no cambia el precio). */
  variante_mitad_id?: string;
  nombre_personalizado?: string;
  precio_unitario?: number;
  cantidad: number;
}

export interface ItemVentaCalculado {
  variante_id: string | null;
  variante_mitad_id?: string | null;
  nombre_personalizado: string | null;
  producto_nombre: string;
  variante_nombre: string;
  cantidad: number;
  precio_unitario: number;
  subtotal: number;
}

/** Cómo llegó la venta a la caja: la persona en el local o el canal del que pidió. */
export const ORIGENES_VENTA = [
  'mostrador',
  'whatsapp',
  'whatsapp_bot',
  'llamada',
  'messenger',
  'instagram',
] as const;
export type OrigenVenta = (typeof ORIGENES_VENTA)[number];

export interface CrearVentaInput {
  cliente: {
    nombre: string;
    apellido?: string;
    telefono?: string;
    correo?: string;
    cedula?: string;
  };
  modalidad: 'local' | 'retiro' | 'domicilio';
  direccion_entrega?: string;
  /** Mesa de una venta en el local (nombre de `mesas`). */
  mesa?: string;
  costo_domicilio?: number;
  metodo_pago: MetodoPago;
  /** Solo con `mixto`: lo que se paga en efectivo (el resto va por transferencia). */
  pago_efectivo?: number;
  notas?: string;
  /** `confirmado` la manda a la pantalla de cocina; sin valor, nace entregada. */
  estado?: 'entregado' | 'confirmado';
  origen?: OrigenVenta;
  /** Campaña de Meta que trajo la venta, la que elige la caja (opcional). */
  origen_campana_id?: string;
  /** Campaña propia (difusión de WhatsApp Business, bot, Messenger o Instagram). */
  campana_mensajeria_id?: string;
  items: ItemVentaInput[];
  usar_puntos?: boolean;
  /** Descuento manual en pesos sobre el subtotal (productos + domicilio). */
  descuento?: number;
  /** Va a cocina sin cobrar: no entra a la caja ni suma puntos hasta cobrarla. */
  por_cobrar?: boolean;
}

export interface VentaDto {
  id: string;
  cliente: {
    nombre: string;
    apellido: string | null;
    telefono: string | null;
    correo: string | null;
    cedula: string | null;
  };
  modalidad: string;
  direccion_entrega: string | null;
  costo_domicilio: number;
  metodo_pago: string;
  total: number;
  created_at: string;
  items: {
    producto_nombre: string;
    variante_nombre: string;
    cantidad: number;
    precio_unitario: number;
    subtotal: number;
  }[];
  puntos_canjeados: number;
  descuento_puntos: number;
  puntos_ganados: number;
}

/** El cliente de una venta del POS tal como queda guardado. */
export interface FilaClienteVenta {
  id: string;
  nombre: string;
  apellido: string | null;
  telefono: string | null;
  correo: string | null;
  cedula: string | null;
  ciudad: string;
  departamento: string;
}

/** El pedido recién creado por una venta del POS. */
export interface FilaPedidoVenta {
  id: string;
  modalidad: string;
  direccion_entrega: string | null;
  costo_domicilio: number;
  metodo_pago: string;
  total: number;
  created_at: string;
  origen_venta: OrigenVenta | null;
}

export interface PedidoAdminDto {
  id: string;
  canal: string;
  cliente: {
    id: string;
    nombre: string;
    apellido: string | null;
    telefono: string | null;
    direccion: string | null;
    correo: string | null;
  };
  modalidad: string;
  direccion_entrega: string | null;
  costo_domicilio: number;
  metodo_pago: string;
  /** Solo en pagos mixtos: cuánto va en efectivo y cuánto por transferencia. */
  pago_efectivo: number | null;
  pago_transferencia: number | null;
  estado: string;
  /** `pendiente` = enviada a cocina sin cobrar (POS). */
  pago_estado: string;
  /** Quién lleva el domicilio (texto libre) y la mesa de una venta en el local. */
  domiciliario: string | null;
  /** Zona de barrios cercanos (la fija la caja); null = sin zona. */
  zona_id: string | null;
  mesa: string | null;
  stock_status: string;
  total: number;
  created_at: string;
  /** Reserva del bot: hora de entrega (ISO). null = lo antes posible. */
  programado_para: string | null;
  /** El cliente mandó el comprobante de transferencia por WhatsApp. */
  tiene_comprobante: boolean;
  /** Lo que el bot o el cliente dejó escrito en el pedido (ej. pizza mitad y mitad). */
  notas: string | null;
  items: {
    variante_id: string | null;
    producto_nombre: string;
    variante_nombre: string;
    cantidad: number;
    precio_unitario: number;
  }[];
}

/** La fila que devuelve `PEDIDO_ADMIN_SELECT`, con sus joins. */
export interface FilaPedidoAdmin {
  id: string;
  canal: string;
  modalidad: string;
  direccion_entrega: string | null;
  costo_domicilio: number;
  metodo_pago: string;
  pago_efectivo?: number | null;
  pago_transferencia?: number | null;
  estado: string;
  pago_estado?: string;
  domiciliario?: string | null;
  zona_id?: string | null;
  mesa?: string | null;
  stock_status: string;
  total: number;
  notas?: string | null;
  created_at: string;
  programado_para?: string | null;
  comprobante_path?: string | null;
  clientes?: {
    id: string;
    nombre: string;
    apellido?: string | null;
    telefono?: string | null;
    direccion?: string | null;
    correo?: string | null;
  } | null;
  items_pedido?:
    | {
        variante_id: string | null;
        nombre_personalizado?: string | null;
        cantidad: number;
        precio_unitario: number;
        variantes_producto?: {
          nombre: string;
          productos?: { nombre: string } | null;
        } | null;
      }[]
    | null;
}

/** Lo que `editarPedido` lee del pedido antes de cambiarlo. */
export interface FilaPedidoParaEditar {
  id: string;
  costo_domicilio: number | null;
  total: number;
  metodo_pago: string;
  pago_efectivo: number | null;
  estado: string;
  modalidad: string;
  items_pedido:
    | {
        variante_id: string | null;
        variante_mitad_id: string | null;
        cantidad: number;
      }[]
    | null;
}

/** Body de `PATCH /admin/pedidos/:id`: método de pago, estado y/o líneas. */
export interface EditarPedidoInput {
  metodo_pago?: string;
  /** Con `mixto`: lo que se paga en efectivo; sin él se parte por la mitad. */
  pago_efectivo?: number;
  estado?: string;
  /** `true` marca como pagado un pedido que salió a cocina sin cobrar. */
  cobrado?: boolean;
  items?: ItemVentaInput[];
}

export const ESTADOS_PEDIDO = [
  'pendiente',
  'confirmado',
  'en_preparacion',
  // Solo domicilio, entre el horno y la entrega — el cliente del bot recibe
  // "va en camino" por WhatsApp.
  'en_camino',
  'entregado',
  'cancelado',
];
export const MODALIDADES_VENTA = ['local', 'retiro', 'domicilio'];
/** Una venta de mostrador nace entregada o, si va a cocina, confirmada. */
export const ESTADOS_INICIALES_VENTA = ['entregado', 'confirmado'];

export const PEDIDO_ADMIN_SELECT =
  'id, canal, modalidad, direccion_entrega, costo_domicilio, metodo_pago, pago_efectivo, pago_transferencia, estado, pago_estado, domiciliario, zona_id, mesa, stock_status, total, notas, created_at, programado_para, comprobante_path, clientes(id, nombre, apellido, telefono, direccion, correo), items_pedido(variante_id, nombre_personalizado, cantidad, precio_unitario, variantes_producto!items_pedido_variante_id_fkey(nombre, productos(nombre)))';
