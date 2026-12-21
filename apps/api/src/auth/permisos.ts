import type { Rol } from './roles.decorator';

export type DecisionAcceso = 'permitir' | 'denegar' | 'suspendido';

export interface EntradaAcceso {
  rol: Rol;
  activo: boolean;
  /** Los roles que el handler acepta (`@Roles`). */
  rolesRequeridos: Rol[];
  /** Ajuste del admin para esta persona en el área de la ruta, si lo hay. */
  ajuste?: boolean | null;
}

/**
 * Regla única de acceso a una ruta del panel:
 * 1. Una cuenta suspendida no entra a nada.
 * 2. Un área quitada (`ajuste === false`) cierra la ruta aunque el rol la tenga.
 *    El admin nunca queda bloqueado por un ajuste.
 * 3. Un área dada (`ajuste === true`) abre lo que haría un empleado. Lo que es
 *    solo de admin (o de un rol propio) sigue cerrado: dar un área no ascende.
 */
export function decidirAcceso({
  rol,
  activo,
  rolesRequeridos,
  ajuste,
}: EntradaAcceso): DecisionAcceso {
  if (!activo) return 'suspendido';
  const esAdmin = rol === 'admin';
  if (!esAdmin && ajuste === false) return 'denegar';
  if (rolesRequeridos.includes(rol)) return 'permitir';
  const abreComoEmpleado =
    ajuste === true && rolesRequeridos.includes('empleado');
  return !esAdmin && abreComoEmpleado ? 'permitir' : 'denegar';
}
