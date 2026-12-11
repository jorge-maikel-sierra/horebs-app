import { Injectable, NotFoundException } from '@nestjs/common';
import { SupabaseService } from '../supabase/supabase.service';
import { errorDeBase } from '../common/error-de-base';

export interface VarianteAdminDto {
  id: string;
  nombre: string;
  precio: number;
  activo: boolean;
}

export interface ProductoAdminDto {
  id: string;
  nombre: string;
  categoria: string;
  activo: boolean;
  destacado: boolean;
  variantes: VarianteAdminDto[];
}

interface FilaProducto {
  id: string;
  nombre: string;
  activo: boolean;
  destacado: boolean;
  categorias: { nombre: string } | null;
  variantes_producto: VarianteAdminDto[] | null;
}

const SELECT_PRODUCTO =
  'id, nombre, activo, destacado, categorias(nombre), variantes_producto(id, nombre, precio, activo)';

function aDto(f: FilaProducto): ProductoAdminDto {
  return {
    id: f.id,
    nombre: f.nombre,
    categoria: f.categorias?.nombre ?? 'Sin categoría',
    activo: f.activo,
    destacado: f.destacado,
    variantes: [...(f.variantes_producto ?? [])].sort(
      (a, b) => a.precio - b.precio,
    ),
  };
}

/** Catálogo del panel: precios y disponibilidad ("agotar") de cada producto. */
@Injectable()
export class ProductosAdminService {
  constructor(private readonly supabase: SupabaseService) {}

  async listar(): Promise<ProductoAdminDto[]> {
    const { data, error } = await this.supabase
      .getClient()
      .from('productos')
      .select(SELECT_PRODUCTO)
      .order('orden', { ascending: true })
      .order('nombre', { ascending: true })
      .returns<FilaProducto[]>();
    if (error) throw errorDeBase(error);
    return (data ?? []).map(aDto);
  }

  async cambiarActivo(id: string, activo: boolean): Promise<ProductoAdminDto> {
    const { data, error } = await this.supabase
      .getClient()
      .from('productos')
      .update({ activo })
      .eq('id', id)
      .select(SELECT_PRODUCTO)
      .maybeSingle<FilaProducto>();
    if (error) throw errorDeBase(error);
    if (!data) throw new NotFoundException('Producto no encontrado.');
    return aDto(data);
  }

  async editarVariante(
    productoId: string,
    varianteId: string,
    cambios: { precio?: number; activo?: boolean },
  ): Promise<ProductoAdminDto> {
    const { data, error } = await this.supabase
      .getClient()
      .from('variantes_producto')
      .update(cambios)
      .eq('id', varianteId)
      .eq('producto_id', productoId)
      .select('id')
      .maybeSingle<{ id: string }>();
    if (error) throw errorDeBase(error);
    if (!data) throw new NotFoundException('Variante no encontrada.');
    const producto = (await this.listar()).find((p) => p.id === productoId);
    if (!producto) throw new NotFoundException('Producto no encontrado.');
    return producto;
  }
}
