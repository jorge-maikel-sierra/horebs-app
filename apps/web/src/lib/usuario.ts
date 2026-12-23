import type { User } from '@supabase/supabase-js';

/**
 * Datos del cliente guardados en su sesión. En el primer ingreso con Google no
 * hay `nombre` ni `apellido` propios: se toman de `full_name`/`name` hasta que
 * la persona guarde los suyos.
 */
export function datosDeUsuario(user: User) {
  const meta = user.user_metadata ?? {};
  const nombreGoogle: string = meta.full_name ?? meta.name ?? '';
  const [nombre, ...resto] = nombreGoogle.split(' ');
  return {
    nombre: (meta.nombre ?? nombre ?? '') as string,
    apellido: (meta.apellido ?? resto.join(' ')) as string,
    telefono: (meta.telefono ?? '') as string,
    direccion: (meta.direccion ?? '') as string,
    correo: user.email ?? '',
    /** Solo la trae Google: no hay carga manual. */
    foto: (meta.avatar_url ?? meta.picture) as string | undefined,
  };
}

export function iniciales(nombre: string, correo: string) {
  return (nombre.trim() || correo).slice(0, 2).toUpperCase();
}
