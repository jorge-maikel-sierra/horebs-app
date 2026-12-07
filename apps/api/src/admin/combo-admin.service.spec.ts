import { NotFoundException } from '@nestjs/common';
import type { SupabaseService } from '../supabase/supabase.service';
import { ComboAdminService } from './combo-admin.service';

function crear(combo: object | null) {
  const update = jest.fn().mockReturnThis();
  const consulta = {
    select: jest.fn().mockReturnThis(),
    ilike: jest.fn().mockReturnThis(),
    order: jest.fn().mockReturnThis(),
    limit: jest.fn().mockReturnThis(),
    eq: jest.fn().mockReturnThis(),
    update,
    maybeSingle: jest.fn().mockResolvedValue({ data: combo, error: null }),
    single: jest
      .fn()
      .mockResolvedValue({ data: { ...combo, activo: false }, error: null }),
  };
  const supabase = {
    getClient: () => ({ from: jest.fn().mockReturnValue(consulta) }),
  } as unknown as SupabaseService;
  return { servicio: new ComboAdminService(supabase), update, consulta };
}

describe('ComboAdminService', () => {
  it('pausa el combo poniendo el producto inactivo', async () => {
    const { servicio, update, consulta } = crear({
      id: 'c1',
      nombre: 'Combo Personal',
      activo: true,
    });

    await expect(servicio.cambiarActivo(false)).resolves.toMatchObject({
      activo: false,
    });
    expect(update).toHaveBeenCalledWith({ activo: false });
    expect(consulta.eq).toHaveBeenCalledWith('id', 'c1');
  });

  it('sin combo en el catálogo es 404', async () => {
    const { servicio } = crear(null);
    await expect(servicio.obtener()).rejects.toBeInstanceOf(NotFoundException);
  });
});
