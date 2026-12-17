import type { AuthError } from '@supabase/supabase-js';

/** Los mensajes de Supabase llegan en inglés; el código sí es estable. */
const MENSAJES: Record<string, string> = {
  invalid_credentials: 'El correo o la contraseña no coinciden.',
  email_not_confirmed: 'Confirma tu correo primero: te enviamos un enlace al crear la cuenta.',
  email_exists: 'Ya hay una cuenta con ese correo.',
  user_already_exists: 'Ya hay una cuenta con ese correo. Inicia sesión.',
  email_address_invalid: 'Ese correo no parece válido. Revísalo.',
  validation_failed: 'Revisa los datos: hay alguno que no es válido.',
  weak_password: 'Esa contraseña es muy fácil de adivinar. Prueba con una más larga.',
  same_password: 'La contraseña nueva tiene que ser distinta de la actual.',
  over_email_send_rate_limit: 'Ya te enviamos varios correos. Espera unos minutos.',
  over_request_rate_limit: 'Fueron muchos intentos seguidos. Espera unos minutos.',
  session_expired: 'Tu sesión venció. Inicia sesión otra vez.',
};

export const errorAcceso = (error: AuthError) =>
  MENSAJES[error.code ?? ''] ?? 'No pudimos completar la acción. Inténtalo de nuevo.';
