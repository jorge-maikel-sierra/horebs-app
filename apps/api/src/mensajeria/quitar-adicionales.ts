import type { ItemCarritoResuelto } from '../catalog/catalog.service';
import { esAdicional, nombreCortoAdicional } from './adicionales';
import type { ItemCarritoPendiente } from './conversaciones.tipos';

// "Cancelar la adición" (19 dic 2026) borró el pedido entero: quitar un
// adicional no toca las pizzas.
const QUITA_ADICIONAL =
  /^(cancel|quit|elimin|borr|sac)\w*\b.*\b(adicion\w*|extra|borde|pepperoni|jamon|pimenton|cebolla|champi\w*|ranchera|pina)\b/;

function normalizar(texto: string): string {
  return texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
}

/** "Cancelar la adición", "quita el borde": no es cancelar el pedido. */
export function quitaUnAdicional(texto: string): boolean {
  return QUITA_ADICIONAL.test(normalizar(texto));
}

export type ResultadoQuitarAdicionales =
  { ok: true; carrito: ItemCarritoPendiente[]; aviso: string } | { ok: false };

/** Quita los adicionales que el texto nombra; si no nombra ninguno, todos. */
export function quitarAdicionales(
  texto: string,
  carrito: ItemCarritoPendiente[],
  resueltos: ItemCarritoResuelto[],
): ResultadoQuitarAdicionales {
  const adicionales = resueltos.filter((i) => esAdicional(i.productoNombre));
  if (adicionales.length === 0) return { ok: false };
  const t = normalizar(texto);
  const nombrados = adicionales.filter((a) =>
    t.includes(normalizar(nombreCortoAdicional(a.productoNombre))),
  );
  const quitar = nombrados.length > 0 ? nombrados : adicionales;
  const ids = new Set(quitar.map((a) => a.varianteId));
  const nombres = quitar
    .map((a) => nombreCortoAdicional(a.productoNombre))
    .join(', ');
  return {
    ok: true,
    carrito: carrito.filter((i) => !ids.has(i.varianteId)),
    aviso: `Listo ✅ Quité ${nombres}. Tu pizza sigue en el pedido.`,
  };
}
