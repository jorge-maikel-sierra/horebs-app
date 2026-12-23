import { ConflictException } from '@nestjs/common';
import type { SupabaseService } from '../supabase/supabase.service';
import { validarObjeto } from '../common/validacion';
import { ESQUEMA_MESA } from './esquemas';
import { MesasAdminService } from './mesas-admin.service';

function crear(abiertos: object[], errorInsert?: { code: string }) {
  const consulta = (data: unknown) => {
    const q = {
      select: jest.fn(),
      eq: jest.fn(),
      order: jest.fn(),
      not: jest.fn(),
      neq: jest.fn(),
      or: jest.fn(),
      insert: jest.fn(),
      update: jest.fn(),
      returns: jest.fn().mockResolvedValue({ data, error: null }),
      single: jest.fn().mockResolvedValue(
        errorInsert
          ? { data: null, error: errorInsert }
          : {
              data: { id: 'm9', nombre: 'Mesa 9', capacidad: 4 },
              error: null,
            },
      ),
    };
    for (const f of [
      q.select,
      q.eq,
      q.order,
      q.not,
      q.neq,
      q.or,
      q.insert,
      q.update,
    ])
      f.mockReturnValue(q);
    return q;
  };
  const supabase = {
    getClient: () => ({
      from: (t: string) =>
        t === 'mesas'
          ? consulta([
              { id: 'm1', nombre: 'Mesa 1', capacidad: 4 },
              { id: 'm2', nombre: 'Mesa 2', capacidad: 4 },
            ])
          : consulta(abiertos),
    }),
  } as unknown as SupabaseService;
  return new MesasAdminService(supabase);
}

describe('MesasAdminService', () => {
  it('marca ocupada la mesa con un pedido abierto', async () => {
    const servicio = crear([
      { id: 'p1', mesa: 'Mesa 2', total: 60000, created_at: 'hoy' },
    ]);
    const mesas = await servicio.listar();
    expect(mesas[0].ocupacion).toBeNull();
    expect(mesas[1].ocupacion).toMatchObject({ pedido_id: 'p1', total: 60000 });
  });

  it('una mesa que pidió dos veces suma los dos pedidos', async () => {
    const servicio = crear([
      { id: 'p1', mesa: 'Mesa 1', total: 60000, created_at: '2026-12-17T21' },
      { id: 'p2', mesa: 'Mesa 1', total: 8000, created_at: '2026-12-17T22' },
    ]);
    const [mesa] = await servicio.listar();
    expect(mesa.ocupacion).toEqual({
      pedido_id: 'p1',
      total: 68000,
      created_at: '2026-12-17T21',
    });
  });

  it('un nombre repetido es 409', async () => {
    const servicio = crear([], { code: '23505' });
    await expect(servicio.crear('Mesa 9', 4)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });
});

describe('ESQUEMA_MESA', () => {
  it('valida nombre y capacidad', () => {
    expect(
      validarObjeto(ESQUEMA_MESA, { nombre: 'Mesa 3', capacidad: 6 }),
    ).toEqual([]);
    expect(validarObjeto(ESQUEMA_MESA, { capacidad: 0 })).not.toEqual([]);
    expect(validarObjeto(ESQUEMA_MESA, { nombre: 'x', otro: 1 })).not.toEqual(
      [],
    );
  });
});
