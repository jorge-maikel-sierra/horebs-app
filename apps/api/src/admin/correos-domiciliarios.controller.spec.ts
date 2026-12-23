import { ROLES_KEY } from '../auth/roles.decorator';
import { CorreosDomiciliariosController as Controlador } from './correos-domiciliarios.controller';

/* eslint-disable @typescript-eslint/unbound-method */
function rolesDe(metodo: () => unknown): string[] {
  return Reflect.getMetadata(ROLES_KEY, metodo) as string[];
}

describe('CorreosDomiciliariosController roles', () => {
  it('la caja (empleado) puede listar los domiciliarios para asignar', () => {
    expect(rolesDe(Controlador.prototype.listar)).toEqual([
      'admin',
      'empleado',
    ]);
  });

  it('crear, activar y borrar siguen siendo solo del admin', () => {
    expect(rolesDe(Controlador.prototype.crear)).toEqual(['admin']);
    expect(rolesDe(Controlador.prototype.cambiarActivo)).toEqual(['admin']);
    expect(rolesDe(Controlador.prototype.eliminar)).toEqual(['admin']);
  });
});
