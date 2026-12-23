import { decidirAcceso } from './permisos';

const base = { activo: true, rolesRequeridos: ['admin', 'empleado'] as const };
const args = (o: Partial<Parameters<typeof decidirAcceso>[0]>) =>
  decidirAcceso({
    rol: 'empleado',
    activo: true,
    rolesRequeridos: [...base.rolesRequeridos],
    ...o,
  });

describe('decidirAcceso', () => {
  it('deja pasar al rol que la ruta nombra', () => {
    expect(args({})).toBe('permitir');
  });
  it('cierra todo a una cuenta suspendida, incluso al admin', () => {
    expect(args({ activo: false })).toBe('suspendido');
    expect(args({ rol: 'admin', activo: false })).toBe('suspendido');
  });
  it('un área quitada cierra la ruta aunque el rol la tenga', () => {
    expect(args({ ajuste: false })).toBe('denegar');
  });
  it('el admin no queda bloqueado por un ajuste', () => {
    expect(args({ rol: 'admin', ajuste: false })).toBe('permitir');
  });
  it('un área dada abre lo que haría un empleado', () => {
    expect(args({ rol: 'mesero', ajuste: true })).toBe('permitir');
    expect(args({ rol: 'cocina', ajuste: true })).toBe('permitir');
  });
  it('un área dada no abre lo que es solo de admin', () => {
    expect(
      args({ rol: 'mesero', ajuste: true, rolesRequeridos: ['admin'] }),
    ).toBe('denegar');
  });
  it('sin ajuste, un rol que la ruta no nombra queda fuera', () => {
    expect(args({ rol: 'mesero' })).toBe('denegar');
    expect(args({ rol: 'cocina', ajuste: null })).toBe('denegar');
  });
});
