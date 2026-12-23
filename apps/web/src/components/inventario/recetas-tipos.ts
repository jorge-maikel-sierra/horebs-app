export type InsumoBasico = { id: string; nombre: string };

export type Subreceta = {
  id: string;
  nombre: string;
  descripcion: string | null;
  rendimiento_g: number;
  costo_calculado: number;
  componentes: { insumo_id: string; insumo_nombre: string; cantidad_necesaria_g: number }[];
};

export type ComponenteReceta = {
  tipo_componente: 'insumo' | 'subreceta';
  insumo_id: string | null;
  insumo_nombre: string | null;
  subreceta_id: string | null;
  subreceta_nombre: string | null;
  cantidad_necesaria_g: number;
};

export type Receta = {
  id: string;
  variante_id: string | null;
  variante_nombre: string | null;
  producto_nombre: string | null;
  nombre: string;
  descripcion: string | null;
  rendimiento_g: number | null;
  activa: boolean;
  costo_calculado: number;
  componentes: ComponenteReceta[];
};

export type Producto = { id: string; nombre: string; variantes: { id: string; nombre: string }[] };

export function costoTexto(n: number): string {
  return `$ ${n.toLocaleString('es-CO', { maximumFractionDigits: 2 })}`;
}
