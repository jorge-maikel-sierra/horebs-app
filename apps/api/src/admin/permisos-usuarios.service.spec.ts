import { ConflictException, NotFoundException } from '@nestjs/common';
import type { SupabaseService } from '../supabase/supabase.service';
import type { AuditoriaPermisosService } from './auditoria-permisos.service';
import { PermisosUsuariosService } from './permisos-usuarios.service';

const ACTOR = { id: 'admin-0', email: 'jefe@correo.co' };

function crear(opciones: { perfil?: unknown; otrosAdmins?: number }) {
  const escrituras: { metodo: string; datos: unknown }[] = [];
  const from = () => {
    const b: Record<string, unknown> = {};
    const encadenar = () => b;
    Object.assign(b, {
      select: encadenar,
      eq: encadenar,
      neq: () =>
        Promise.resolve({ count: opciones.otrosAdmins ?? 0, error: null }),
      update: (datos: unknown) => {
        escrituras.push({ metodo: 'update', datos });
        return Object.assign(Promise.resolve({ error: null }), b);
      },
      upsert: (datos: unknown) => {
        escrituras.push({ metodo: 'upsert', datos });
        return Promise.resolve({ error: null });
      },
      delete: () => {
        escrituras.push({ metodo: 'delete', datos: null });
        return Object.assign(Promise.resolve({ error: null }), b);
      },
      returns: () => Promise.resolve({ data: [], error: null }),
      maybeSingle: () =>
        Promise.resolve({ data: opciones.perfil ?? null, error: null }),
    });
    return b;
  };
  const auditoria = { registrar: jest.fn() };
  const servicio = new PermisosUsuariosService(
    { getClient: () => ({ from }) } as unknown as SupabaseService,
    auditoria as unknown as AuditoriaPermisosService,
  );
  return { servicio, escrituras, auditoria };
}

const perfil = (rol: string) => ({
  id: 'u-1',
  email: 'ana@correo.co',
  rol,
  activo: true,
});

describe('PermisosUsuariosService', () => {
  it('dar un área la guarda y la anota en la auditoría', async () => {
    const { servicio, escrituras, auditoria } = crear({
      perfil: perfil('mesero'),
    });

    await servicio.fijar(ACTOR, 'u-1', 'inventario', true);

    expect(escrituras[0]).toEqual({
      metodo: 'upsert',
      datos: {
        usuario_id: 'u-1',
        area: 'inventario',
        acceso: true,
        otorgado_por: 'admin-0',
      },
    });
    expect(auditoria.registrar).toHaveBeenCalledWith(
      ACTOR,
      'permiso',
      expect.objectContaining({ email: 'ana@correo.co' }),
      { area: 'inventario', acceso: true },
    );
  });

  it('null borra el ajuste', async () => {
    const { servicio, escrituras } = crear({ perfil: perfil('mesero') });

    await servicio.fijar(ACTOR, 'u-1', 'clientes', null);

    expect(escrituras[0].metodo).toBe('delete');
  });

  it('una persona sin acceso al panel es 404 y no escribe', async () => {
    const { servicio, escrituras } = crear({});

    await expect(servicio.fijar(ACTOR, 'u-1', 'caja', true)).rejects.toThrow(
      NotFoundException,
    );
    expect(escrituras).toEqual([]);
  });

  it('nadie se suspende a sí mismo', async () => {
    const { servicio } = crear({ perfil: perfil('admin') });

    await expect(
      servicio.cambiarActivo(ACTOR, ACTOR.id, false),
    ).rejects.toThrow(ConflictException);
  });

  it('no se suspende al último administrador activo', async () => {
    const { servicio, escrituras } = crear({
      perfil: perfil('admin'),
      otrosAdmins: 0,
    });

    await expect(servicio.cambiarActivo(ACTOR, 'u-1', false)).rejects.toThrow(
      ConflictException,
    );
    expect(escrituras).toEqual([]);
  });

  it('suspender a un admin con otro activo sí se puede, y se anota', async () => {
    const { servicio, escrituras, auditoria } = crear({
      perfil: perfil('admin'),
      otrosAdmins: 1,
    });

    await servicio.cambiarActivo(ACTOR, 'u-1', false);

    expect(escrituras[0]).toEqual({
      metodo: 'update',
      datos: { activo: false },
    });
    expect(auditoria.registrar).toHaveBeenCalledWith(
      ACTOR,
      'suspender',
      expect.anything(),
    );
  });

  it('reactivar no exige otro admin', async () => {
    const { servicio } = crear({ perfil: perfil('admin'), otrosAdmins: 0 });

    await expect(
      servicio.cambiarActivo(ACTOR, 'u-1', true),
    ).resolves.toBeUndefined();
  });
});
