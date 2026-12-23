import type { MetodoPago } from '../common/metodos-pago';
import type { AtribucionWeb, AtribucionWebInput } from './atribucion-web';

export interface CrearPedidoItemInput {
  variante_id: string;
  cantidad: number;
  /** Solo lo manda el bot (pizza mitad y mitad); el checkout web lo ignora. */
  variante_mitad_id?: string | null;
}

export interface CrearPedidoInput {
  cliente: {
    nombre: string;
    apellido: string;
    telefono: string;
    correo: string;
    direccion?: string;
  };
  modalidad: 'domicilio' | 'retiro';
  direccion_entrega?: string;
  metodo_pago: MetodoPago;
  notas?: string;
  items: CrearPedidoItemInput[];
  usar_puntos?: boolean;
  /**
   * El frontend genera un UUID una sola vez por intento de checkout (no
   * por click) y lo reenvía tal cual en reintentos de red o si el mismo
   * submit dispara dos requests casi simultáneos (doble clic más rápido
   * que el disabled del botón). Con la columna `idempotency_key` (unique)
   * de `pedidos`, el segundo insert choca contra la restricción en vez de
   * crear un pedido duplicado con el stock descontado dos veces.
   */
  idempotency_key?: string;
  /** Cookies de Meta, UTM y URL del checkout web, para la API de conversiones. */
  atribucion?: AtribucionWebInput;
}

/**
 * Pedido armado por el bot de WhatsApp: el cliente no tiene por qué dar un
 * correo (lo identifica su teléfono) y puede pedir para comer en el local.
 */
export interface CrearPedidoWhatsappInput extends Omit<
  CrearPedidoInput,
  'cliente' | 'modalidad'
> {
  cliente: {
    nombre: string;
    apellido: string;
    telefono: string;
    direccion?: string;
  };
  modalidad: 'domicilio' | 'retiro' | 'local';
  /** Reserva: hora de entrega (ISO). null/ausente = lo antes posible. */
  programado_para?: string | null;
  /** Descuento del 20% sobre las pizzas (miércoles y jueves hasta las 8 p.m.): lo pide el checkout del bot de Messenger e Instagram. */
  aplicar_promocion?: boolean;
  /** Oferta del 10% del seguimiento: solo pizzas personales, no se suma al 20%. */
  oferta_seguimiento?: boolean;
}

export type CanalPedido = 'web' | 'whatsapp' | 'messenger' | 'instagram';

/** Lo común a las dos entradas — el correo solo lo exige la web. */
export type DatosPedido = Omit<CrearPedidoInput, 'cliente' | 'modalidad'> & {
  cliente: CrearPedidoWhatsappInput['cliente'] & { correo?: string };
  modalidad: CrearPedidoWhatsappInput['modalidad'];
  programado_para?: string | null;
  aplicar_promocion?: boolean;
  /** 10% en pizzas personales de la oferta del seguimiento (no se suma al 20%). */
  oferta_seguimiento?: boolean;
  atribucion_web?: AtribucionWeb | null;
};

export interface ClienteBotDto {
  id: string;
  nombre: string | null;
  apellido: string | null;
  direccion: string | null;
  puntosActuales: number;
}

export interface PedidoParaAvisoDto {
  id: string;
  canal: string;
  estado: string;
  modalidad: string;
  direccionEntrega: string | null;
  /** Teléfono local del cliente (3187592616), sin el 57. */
  telefono: string | null;
  /** Solo en pedidosParaRecompra: puntos de este pedido y saldo actual. */
  puntosGanados?: number;
  puntosActuales?: number;
  /** Solo en pedidosParaRecompra: id del cliente en el chat (PSID en Messenger). */
  identificadorChat?: string | null;
}

export interface UltimoPedidoDto {
  items: { varianteId: string; cantidad: number }[];
  direccionEntrega: string | null;
}

export interface PedidoItemDto {
  variante_id: string | null;
  producto_nombre: string;
  variante_nombre: string;
  cantidad: number;
  precio_unitario: number;
  subtotal: number;
}

export interface PedidoDto {
  id: string;
  cliente: {
    nombre: string;
    apellido: string | null;
    telefono: string;
    correo: string | null;
    direccion: string | null;
  };
  modalidad: string;
  direccion_entrega: string | null;
  costo_domicilio: number;
  metodo_pago: string;
  /** Solo en pagos mixtos. */
  pago_efectivo: number | null;
  pago_transferencia: number | null;
  estado: string;
  total: number;
  notas: string | null;
  created_at: string;
  items: PedidoItemDto[];
  puntos_canjeados: number;
  descuento_puntos: number;
  puntos_ganados: number;
}

export interface PedidoResumenDto {
  id: string;
  estado: string;
  /** 'pos' si lo registró la caja: nace entregado aunque no haya salido. */
  canal: string;
  total: number;
  created_at: string;
  items: {
    producto_nombre: string;
    variante_nombre: string;
    cantidad: number;
  }[];
}

/** El cliente tal como lo devuelve el upsert del checkout. */
export interface FilaClientePedido {
  id: string;
  nombre: string;
  apellido: string | null;
  telefono: string;
  correo: string | null;
  direccion: string | null;
}

/** El pedido recién insertado, con las columnas de `PEDIDO_CREADO_SELECT`. */
export interface FilaPedidoCreado {
  id: string;
  modalidad: string;
  direccion_entrega: string | null;
  costo_domicilio: number;
  metodo_pago: string;
  pago_efectivo?: number | null;
  pago_transferencia?: number | null;
  estado: string;
  total: number;
  notas: string | null;
  created_at: string;
}

export interface FilaItemPedido {
  variante_id: string | null;
  cantidad: number;
  precio_unitario: number;
  subtotal: number;
  variantes_producto: {
    nombre: string;
    productos: { nombre: string } | null;
  } | null;
}

/** Un pedido con su cliente e ítems, con las columnas de `PEDIDO_COMPLETO_SELECT`. */
export interface FilaPedidoCompleto extends FilaPedidoCreado {
  puntos_canjeados: number;
  descuento_puntos: number;
  puntos_ganados: number;
  clientes: Omit<FilaClientePedido, 'id'> | null;
  items_pedido: FilaItemPedido[] | null;
}

export const CLIENTE_PEDIDO_SELECT =
  'id, nombre, apellido, telefono, correo, direccion';

export const PEDIDO_CREADO_SELECT =
  'id, modalidad, direccion_entrega, costo_domicilio, metodo_pago, pago_efectivo, pago_transferencia, estado, total, notas, created_at';

export const PEDIDO_COMPLETO_SELECT =
  'id, modalidad, direccion_entrega, costo_domicilio, metodo_pago, pago_efectivo, pago_transferencia, estado, total, notas, created_at, puntos_canjeados, descuento_puntos, puntos_ganados, clientes(nombre, apellido, telefono, correo, direccion), items_pedido(variante_id, cantidad, precio_unitario, subtotal, variantes_producto!items_pedido_variante_id_fkey(nombre, productos(nombre)))';

/** Último pedido ligado a un chat; `canal` 'pos' si lo registró la caja. */
export interface PedidoDeConversacion {
  id: string;
  estado: string;
  modalidad: string;
  canal: string;
  total: number;
}
