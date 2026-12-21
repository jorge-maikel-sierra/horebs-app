import { ConflictException, NotFoundException } from '@nestjs/common';
import type { SupabaseService } from '../supabase/supabase.service';
import type { CorreosDomiciliariosService } from './correos-domiciliarios.service';
import type { AuditoriaPermisosService } from './auditoria-permisos.service';
import type { PermisosUsuariosService } from './permisos-usuarios.service';
import { UsuariosAdminService } from './usuarios-admin.service';

const ACTOR = { id: 'admin-0', email: 'jefe@correo.co' };

interface Escritura {
  metodo: string;
  datos: unknown;
}

const POR_PAGINA = 200;

const usuario = (n: number, email: string, user_metadata = {}) => ({
  id: `u-${n}`,
  email,
  user_metadata,
});

/** Una página de usuarios de Auth por llamada, en orden. */
function crearServicio(paginas: ReturnType<typeof usuario>[][]) {
  const escrituras: Escritura[] = [];
  const consultadas: number[] = [];
  let resultadoPerfil: unknown = { id: 'u-1', rol: 'admin' };
  const from = () => {
    const b = {
      select: () => b,
      order: () => b,
      returns: () => Promise.resolve({ data: [{ id: 'u-1' }], error: null }),
      upsert: (datos: unknown) => {
        escrituras.push({ metodo: 'upsert', datos });
        return b;
      },
      delete: () => {
        escrituras.push({ metodo: 'delete', datos: null });
        return b;
      },
      // `await` sobre el propio builder termina un delete sin select.
      eq: () => Object.assign(Promise.resolve({ error: null }), b),
      maybeSingle: () =>
        Promise.resolve({ data: resultadoPerfil, error: null }),
      single: () => Promise.resolve({ data: resultadoPerfil, error: null }),
    };
    return b;
  };
  const listUsers = ({ page }: { page: number }) => {
    consultadas.push(page);
    return Promise.resolve({
      data: { users: paginas[page - 1] ?? [] },
      error: null,
    });
  };
  const domiciliarios = { habilitar: jest.fn(), pausar: jest.fn() };
  const permisos = {
    deTodos: () => Promise.resolve(new Map()),
    deUsuario: () => Promise.resolve({}),
    exigirOtroAdmin: jest.fn(),
    perfil: () =>
      Promise.resolve({ id: 'u-1', email: 'x@y.co', rol: 'empleado' }),
  };
  const auditoria = { registrar: jest.fn() };
  const servicio = new UsuariosAdminService(
    {
      getClient: () => ({ from, auth: { admin: { listUsers } } }),
    } as unknown as SupabaseService,
    domiciliarios as unknown as CorreosDomiciliariosService,
    permisos as unknown as PermisosUsuariosService,
    auditoria as unknown as AuditoriaPermisosService,
  );
  return {
    servicio,
    escrituras,
    consultadas,
    domiciliarios,
    permisos,
    auditoria,
    perfil: (p: unknown) => {
      resultadoPerfil = p;
    },
  };
}

describe('UsuariosAdminService', () => {
  it('lista el personal con acceso al panel', async () => {
    const { servicio } = crearServicio([]);

    await expect(servicio.listarUsuarios()).resolves.toEqual([
      { id: 'u-1', permisos: {} },
    ]);
  });

  it('asignar rol a un correo sin cuenta es 404 y no escribe', async () => {
    const { servicio, escrituras } = crearServicio([
      [usuario(1, 'otra@correo.co')],
    ]);

    await expect(
      servicio.asignarRol({ email: 'nadie@correo.co', rol: 'empleado' }, ACTOR),
    ).rejects.toThrow(NotFoundException);
    expect(escrituras).toEqual([]);
  });

  it('busca el correo sin importar mayúsculas ni espacios', async () => {
    const { servicio, escrituras } = crearServicio([
      [usuario(1, 'Ana@Correo.co')],
    ]);

    await servicio.asignarRol(
      { email: '  ana@correo.CO ', rol: 'empleado' },
      ACTOR,
    );

    expect(escrituras[0]).toEqual({
      metodo: 'upsert',
      datos: { id: 'u-1', email: 'Ana@Correo.co', rol: 'empleado' },
    });
  });

  it('solo toca la cédula si la llamada la trae', async () => {
    const sin = crearServicio([[usuario(1, 'ana@correo.co')]]);
    const con = crearServicio([[usuario(1, 'ana@correo.co')]]);
    const vacia = crearServicio([[usuario(1, 'ana@correo.co')]]);

    await sin.servicio.asignarRol(
      { email: 'ana@correo.co', rol: 'admin' },
      ACTOR,
    );
    await con.servicio.asignarRol(
      {
        email: 'ana@correo.co',
        rol: 'admin',
        cedula: ' 123 ',
      },
      ACTOR,
    );
    await vacia.servicio.asignarRol(
      {
        email: 'ana@correo.co',
        rol: 'admin',
        cedula: '  ',
      },
      ACTOR,
    );

    expect(sin.escrituras[0].datos).not.toHaveProperty('cedula');
    expect(con.escrituras[0].datos).toHaveProperty('cedula', '123');
    expect(vacia.escrituras[0].datos).toHaveProperty('cedula', null);
  });

  it('sigue buscando en la página siguiente si la primera vino llena', async () => {
    const llena = Array.from({ length: POR_PAGINA }, (_, i) =>
      usuario(i, `u${i}@correo.co`),
    );
    const { servicio, consultadas } = crearServicio([
      llena,
      [usuario(999, 'ana@correo.co')],
    ]);

    await servicio.asignarRol(
      { email: 'ana@correo.co', rol: 'empleado' },
      ACTOR,
    );

    expect(consultadas).toEqual([1, 2]);
  });

  it('al pasar a mesero se borran sus avisos push (traen chats de clientes)', async () => {
    const { servicio, escrituras } = crearServicio([
      [usuario(1, 'ana@correo.co')],
    ]);

    await servicio.asignarRol({ email: 'ana@correo.co', rol: 'mesero' }, ACTOR);

    expect(escrituras.map((e) => e.metodo)).toEqual(['upsert', 'delete']);
  });

  it('un domiciliario nuevo queda en la lista para asignarle domicilios', async () => {
    const { servicio, domiciliarios, perfil } = crearServicio([
      [usuario(1, 'luis@correo.co', { full_name: 'Luis Pérez' })],
    ]);
    perfil({ id: 'u-1', email: 'luis@correo.co', rol: 'domiciliario' });

    await servicio.asignarRol(
      { email: 'luis@correo.co', rol: 'domiciliario' },
      ACTOR,
    );

    expect(domiciliarios.habilitar).toHaveBeenCalledWith(
      'luis@correo.co',
      'Luis Pérez',
    );
  });

  it('al quitarle el acceso a un domiciliario deja de recibir domicilios', async () => {
    const { servicio, domiciliarios, perfil } = crearServicio([]);
    perfil({ email: 'luis@correo.co', rol: 'domiciliario' });

    await servicio.quitarRol('u-1', ACTOR);

    expect(domiciliarios.pausar).toHaveBeenCalledWith('luis@correo.co');
  });

  it('quitar el rol borra el perfil', async () => {
    const { servicio, escrituras } = crearServicio([]);

    await servicio.quitarRol('u-1', ACTOR);

    expect(escrituras).toEqual([{ metodo: 'delete', datos: null }]);
  });

  it('no deja que un admin se cambie su propio rol ni se quite el acceso', async () => {
    const { servicio, escrituras } = crearServicio([
      [{ id: ACTOR.id, email: 'jefe@correo.co', user_metadata: {} }],
    ]);

    await expect(
      servicio.asignarRol({ email: 'jefe@correo.co', rol: 'empleado' }, ACTOR),
    ).rejects.toThrow(ConflictException);
    await expect(servicio.quitarRol(ACTOR.id, ACTOR)).rejects.toThrow(
      ConflictException,
    );
    expect(escrituras).toEqual([]);
  });

  it('anota en la auditoría quién cambió el rol de quién', async () => {
    const { servicio, auditoria } = crearServicio([
      [usuario(1, 'ana@correo.co')],
    ]);

    await servicio.asignarRol({ email: 'ana@correo.co', rol: 'cocina' }, ACTOR);

    expect(auditoria.registrar).toHaveBeenCalledWith(
      ACTOR,
      'rol',
      expect.anything(),
      { rol: 'cocina' },
    );
  });
});
