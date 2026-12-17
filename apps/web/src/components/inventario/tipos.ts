import type { UnidadMedida } from '@/lib/formato';

export type Insumo = {
  id: string;
  nombre: string;
  categoria: string;
  unidad_medida: UnidadMedida;
  stock_actual_g: number;
  stock_minimo_g: number;
  costo_unitario_g: number;
  proveedor_principal: string | null;
  fecha_ultima_compra: string | null;
  activo: boolean;
};
