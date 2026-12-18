import type { ItemCarritoResuelto } from '../catalog/catalog.service';
import { esAdicional, nombreCortoAdicional } from './adicionales';
import type { ItemCarritoPendiente } from './conversaciones.tipos';

/**
 * Quitar un producto que no es pizza ("quita la Coca-Cola") o bajar una
 * cantidad ("solo una"). El 16 dic 2026 un cliente con dos Hawaianas por error
 * escribió "Solo una" y el bot lo pasó a una persona.
 */
export type EdicionItems =
  { tipo: 'quitarItem'; texto: string } | { tipo: 'cantidad'; texto: string };

export type ResultadoItems =
  | { ok: true; carrito: ItemCarritoPendiente[]; aviso: string }
  | { ok: false; texto: string };

const MIN_LETRAS_PALABRA = 4;
const QUITA_ITEM =
  /\b(quita\w*|elimina\w*|saca\w*|borra\w*|sin (la|el|los|las)|ya no quiero)\b/;
const SOLO_UNA =
  /^(solo|solamente|nada mas|es solo|era solo)?\s*(una|uno|1)( sola| solo| nada mas)?\s*(pizza|unidad|pieza)?[.!\s]*$|\b(solo|solamente) (una|uno|1)\b|\buna sola\b/;

function limpio(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** null si el mensaje no pide quitar un producto ni bajar una cantidad. */
export function leerEdicionItems(texto: string): EdicionItems | null {
  const t = limpio(texto);
  if (texto.includes('?')) return null;
  if (SOLO_UNA.test(t)) return { tipo: 'cantidad', texto: t };
  if (QUITA_ITEM.test(t)) return { tipo: 'quitarItem', texto: t };
  return null;
}

function palabras(nombre: string): string[] {
  return limpio(nombreCortoAdicional(nombre))
    .split(' ')
    .filter((p) => p.length >= MIN_LETRAS_PALABRA && p !== 'pizza');
}

/** Los productos del carrito que el texto nombra por alguna palabra de su nombre. */
function nombrados(
  t: string,
  items: ItemCarritoResuelto[],
): ItemCarritoResuelto[] {
  return items.filter((i) =>
    palabras(i.productoNombre).some((p) => t.includes(p)),
  );
}

const lista = (items: ItemCarritoResuelto[]): string =>
  items.map((i) => `• ${i.cantidad}x ${i.productoNombre}`).join('\n');

function quitarItem(
  t: string,
  carrito: ItemCarritoPendiente[],
  resueltos: ItemCarritoResuelto[],
): ResultadoItems {
  // "Quita la pizza" y los cambios de pizza los resuelve edicion-carrito.
  const candidatos = nombrados(
    t,
    resueltos.filter((i) => !i.conTamanos || esAdicional(i.productoNombre)),
  );
  if (candidatos.length === 0) return { ok: false, texto: '' };
  if (candidatos.length > 1) {
    return {
      ok: false,
      texto: `¿Cuál quito? Dime el nombre:\n${lista(candidatos)}`,
    };
  }
  const [quitar] = candidatos;
  const quedan = carrito.filter((i) => i.varianteId !== quitar.varianteId);
  if (quedan.length === 0) {
    return {
      ok: false,
      texto:
        'Eso es lo único del pedido 🙏 Si quieres empezar de nuevo, escribe *cancelar*.',
    };
  }
  return {
    ok: true,
    carrito: quedan,
    aviso: `Listo ✅ Quité ${nombreCortoAdicional(quitar.productoNombre)} del pedido.`,
  };
}

function bajarCantidad(
  t: string,
  carrito: ItemCarritoPendiente[],
  resueltos: ItemCarritoResuelto[],
): ResultadoItems {
  const varias = resueltos.filter((i) => i.cantidad > 1);
  const porNombre = nombrados(t, varias);
  const candidatos = porNombre.length > 0 ? porNombre : varias;
  if (candidatos.length === 0) return { ok: false, texto: '' };
  if (candidatos.length > 1) {
    return {
      ok: false,
      texto: `¿De cuál quieres solo una? Dime el nombre:\n${lista(candidatos)}`,
    };
  }
  const [uno] = candidatos;
  return {
    ok: true,
    carrito: carrito.map((i) =>
      i.varianteId === uno.varianteId ? { ...i, cantidad: 1 } : i,
    ),
    aviso: `Listo ✅ Dejé solo 1x ${uno.productoNombre}.`,
  };
}

/** Aplica la edición al carrito; nada se guarda acá. */
export function aplicarEdicionItems(
  edicion: EdicionItems,
  carrito: ItemCarritoPendiente[],
  resueltos: ItemCarritoResuelto[],
): ResultadoItems {
  return edicion.tipo === 'cantidad'
    ? bajarCantidad(edicion.texto, carrito, resueltos)
    : quitarItem(edicion.texto, carrito, resueltos);
}
