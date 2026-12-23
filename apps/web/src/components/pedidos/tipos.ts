export type ItemPedido = {
  variante_id: string | null;
  producto_nombre: string;
  variante_nombre: string;
  cantidad: number;
  precio_unitario: number;
};

export type ItemEdit = ItemPedido & { id: string };

export type ClientePedido = {
  id: string;
  nombre: string;
  apellido: string | null;
  telefono: string | null;
  direccion: string | null;
  correo: string | null;
};

export type PedidoAdmin = {
  id: string;
  canal: 'web' | 'pos' | 'whatsapp' | 'messenger' | 'instagram';
  cliente: ClientePedido;
  modalidad: string;
  direccion_entrega: string | null;
  costo_domicilio: number;
  metodo_pago: string;
  /** Solo en pagos mixtos. */
  pago_efectivo?: number | null;
  pago_transferencia?: number | null;
  estado: string;
  /** `pendiente` = salió a cocina desde el POS sin cobrar. */
  pago_estado?: string;
  /** Quién lleva el domicilio y la mesa de la venta en el local. */
  domiciliario?: string | null;
  /** Zona de barrios cercanos que la caja le dio al domicilio. */
  zona_id?: string | null;
  mesa?: string | null;
  stock_status: string;
  /** Reserva del bot: hora de entrega (ISO). null = lo antes posible. */
  programado_para?: string | null;
  /** El cliente mandó el comprobante de transferencia por WhatsApp. */
  tiene_comprobante?: boolean;
  /** Lo que el bot o el cliente dejó escrito (ej. pizza mitad y mitad). */
  notas?: string | null;
  total: number;
  created_at: string;
  items: ItemPedido[];
};

export type Variante = {
  id: string;
  nombre: string;
  precio: number;
  precio_oferta: number | null;
};

export type Producto = {
  id: string;
  nombre: string;
  categoria_id: string;
  imagen_url?: string | null;
  variantes: Variante[];
};

export type Categoria = { id: string; nombre: string; orden: number };

export function nombreDelCliente(
  c: Pick<ClientePedido, 'nombre' | 'apellido'>,
) {
  return c.nombre
    ? `${c.nombre} ${c.apellido ?? ''}`.trim()
    : 'Cliente sin nombre';
}

export function etiquetaItem(
  i: Pick<ItemPedido, 'producto_nombre' | 'variante_nombre'>,
) {
  return i.variante_nombre
    ? `${i.producto_nombre} (${i.variante_nombre})`
    : i.producto_nombre;
}
