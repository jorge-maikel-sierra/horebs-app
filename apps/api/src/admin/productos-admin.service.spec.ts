import { NotFoundException } from '@nestjs/common';
import type { SupabaseService } from '../supabase/supabase.service';
import { validarObjeto } from '../common/validacion';
import { ESQUEMA_EDITAR_VARIANTE } from './esquemas';
import { ProductosAdminService } from './productos-admin.service';

const FILA = {
  id: 'p1',
  nombre: 'Hawaiana',
  activo: true,
  destacado: false,
  categorias: { nombre: 'Pizzas' },
  variantes_producto: [
    { id: 'v2', nombre: 'Grande', precio: 45000, activo: true },
    { id: 'v1', nombre: 'Personal', precio: 20000, activo: true },
  ],
};

function crear(fila: object | null) {
  const update = jest.fn().mockReturnThis();
  const consulta = {
    select: jest.fn().mockReturnThis(),
    order: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    update,
    returns: jest.fn().mockResolvedValue({ data: [FILA], error: null }),
    maybeSingle: jest.fn().mockResolvedValue({ data: fila, error: null }),
  };
  const supabase = {
    getClient: () => ({ from: jest.fn().mockReturnValue(consulta) }),
  } as unknown as SupabaseService;
  return { servicio: new ProductosAdminService(supabase), update };
}

describe('ProductosAdminService', () => {
  it('lista con las variantes ordenadas por precio', async () => {
    const { servicio } = crear(FILA);
    const [producto] = await servicio.listar();
    expect(producto.categoria).toBe('Pizzas');
    expect(producto.variantes.map((v) => v.precio)).toEqual([20000, 45000]);
  });

  it('agotar pone el producto inactivo', async () => {
    const { servicio, update } = crear({ ...FILA, activo: false });
    await expect(servicio.cambiarActivo('p1', false)).resolves.toMatchObject({
      activo: false,
    });
    expect(update).toHaveBeenCalledWith({ activo: false });
  });

  it('un producto que no existe es 404', async () => {
    const { servicio } = crear(null);
    await expect(servicio.cambiarActivo('p1', false)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});

describe('ESQUEMA_EDITAR_VARIANTE', () => {
  it('acepta precio entero y activo', () => {
    expect(
      validarObjeto(ESQUEMA_EDITAR_VARIANTE, { precio: 21000, activo: true }),
    ).toEqual([]);
  });
  it('rechaza precio negativo o decimal', () => {
    expect(validarObjeto(ESQUEMA_EDITAR_VARIANTE, { precio: -1 })).not.toEqual(
      [],
    );
    expect(validarObjeto(ESQUEMA_EDITAR_VARIANTE, { precio: 1.5 })).not.toEqual(
      [],
    );
  });
  it('rechaza campos desconocidos', () => {
    expect(validarObjeto(ESQUEMA_EDITAR_VARIANTE, { nombre: 'x' })).not.toEqual(
      [],
    );
  });
});
