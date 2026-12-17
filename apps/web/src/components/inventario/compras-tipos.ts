export type InsumoBasico = { id: string; nombre: string };

export type UnidadCompra = 'kg' | 'g' | 'unidad';

export type DetalleCompra = {
  id: string;
  insumo_id: string | null;
  insumo_nombre: string | null;
  producto_comprado: string;
  cantidad: number;
  unidad_medida_compra: UnidadCompra;
  valor_unitario: number;
  total_linea: number;
  estado_procesado: 'pendiente' | 'procesado' | 'excluido';
  fecha_procesado: string | null;
};

export type Compra = {
  id: string;
  numero_factura: string | null;
  proveedor: string;
  fecha: string;
  subtotal: number;
  otros_cargos: number;
  metodo_pago: string;
  categoria: string | null;
  created_at: string;
  detalle: DetalleCompra[];
};
