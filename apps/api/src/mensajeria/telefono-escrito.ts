import { validarTelefonoCO } from './checkout-whatsapp';
import { normalizarConsulta } from './intenciones-whatsapp';

/**
 * El teléfono que el cliente ya escribió en el chat. El 27 nov 2026 una
 * clienta de Messenger lo dio dos veces antes de que el bot se lo pidiera,
 * escribió "a ese el q t di" y el bot se lo pidió tres veces más.
 */

// Los dígitos que el cliente separó con espacios, puntos o guiones
// ("315 786 1208", "315-786-1208") se juntan antes de buscar el número.
const SEPARADOR_ENTRE_DIGITOS = /(\d)[ .-](?=\d)/g;
const BLOQUE_DE_DIGITOS = /\d{10,12}/g;

function celularesDe(mensaje: string): string[] {
  const juntos = mensaje
    .replace(/\+/g, '')
    .replace(SEPARADOR_ENTRE_DIGITOS, '$1');
  const bloques: string[] = juntos.match(BLOQUE_DE_DIGITOS) ?? [];
  return bloques.flatMap((bloque) => {
    const telefono = validarTelefonoCO(bloque);
    return telefono?.startsWith('3') ? [telefono] : [];
  });
}

/** Cuántos mensajes del cliente se revisan antes de pedir el número. */
export const MENSAJES_CON_TELEFONO = 10;

/** El último celular válido que aparece en los mensajes (del más viejo al más nuevo). */
export function telefonoEnMensajes(mensajes: string[]): string | null {
  for (const mensaje of [...mensajes].reverse()) {
    const hallado = celularesDe(mensaje).at(-1);
    if (hallado) return hallado;
  }
  return null;
}

const REFERENCIA =
  /\b(ese|ese mismo|el mismo|este|el que (te|le) (di|pase|mande|envie|escribi)|el (q|que) (t|te) di|ya (te|se) lo di|ya lo (di|envie|mande|escribi)|arriba)\b/;

/** "A ese el q t di", "el mismo", "ya te lo di": el número está más arriba en el chat. */
export function esReferenciaAlTelefono(texto: string): boolean {
  const t = normalizarConsulta(texto);
  return !/\d/.test(t) && REFERENCIA.test(t);
}

export function textoTelefonoTomado(telefono: string): string {
  return `📱 Te contactamos al ${telefono}, el número que me escribiste.`;
}
