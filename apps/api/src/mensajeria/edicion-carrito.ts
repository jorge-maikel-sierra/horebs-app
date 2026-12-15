import type {
  ItemCarritoResuelto,
  ProductoDto,
} from '../catalog/catalog.service';
import {
  adicionalesDeCatalogo,
  esAdicional,
  pizzasDelCarrito,
  sumarAlCarrito,
  varianteParaTamano,
} from './adicionales';
import type { ItemCarritoPendiente } from './conversaciones.tipos';

/**
 * Cambiar el carrito con palabras ("las dos pizzas son grandes", "quita la
 * pizza 2"). El 14 dic 2026 un cliente pidió tres veces pasar dos pizzas a
 * grande, el bot no tenía cómo y terminó con una persona ($122.000).
 */
export type EdicionCarrito =
  | { tipo: 'tamano'; tamano: string; selector: SelectorPizza }
  | { tipo: 'quitar'; selector: SelectorPizza };

export interface SelectorPizza {
  todas: boolean;
  numero: number | null;
  /** Texto normalizado, para buscar el sabor entre las pizzas del carrito. */
  texto: string;
}

export type ResultadoEdicion =
  | { ok: true; carrito: ItemCarritoPendiente[]; aviso: string }
  | { ok: false; texto: string };

function normalizar(texto: string): string {
  return texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
}

const TAMANO = /\b(personal(?:es)?|medianas?|grandes?)\b/g;
const CAMBIA =
  /\b(cambi\w*|pasa\w*|pasar\w*|ponla\w*|ponlas|ponle|mejor|sean)\b/;
// Preguntar por un tamaño no es pedir el cambio ("cuántas porciones son la grande").
const PREGUNTA =
  /\b(cuantas?|cuantos?|cual|cuales|porciones|precio|vale|valen|cuesta|alcanza|personas|centimetros)\b/;
// "Otra pizza grande" o "agrega una grande" es un pedido nuevo, no un cambio.
const AGREGA = /\b(otra|otro|agrega\w*|anade|adiciona\w*|sumale)\b/;
const QUITA = /\b(quita\w*|elimina\w*|saca\w*|borra\w*|sin la|ya no quiero)\b/;
const TODAS = /\b(ambas|ambos|las dos|los dos|las 2|todas|las pizzas)\b/;
const ORDINALES = ['primera', 'segunda', 'tercera'];

function selectorDe(t: string): SelectorPizza {
  const dicho = /\b(?:pizza|la|el|numero|#)\s*(\d)\b/.exec(t)?.[1];
  const ordinal = /\b(primera|segunda|tercera)\b/.exec(t)?.[1];
  return {
    todas: TODAS.test(t),
    numero: dicho
      ? Number(dicho)
      : ordinal
        ? ORDINALES.indexOf(ordinal) + 1
        : null,
    texto: t,
  };
}

/** null si el mensaje no pide cambiar el tamaño ni quitar una pizza. */
export function leerEdicionCarrito(texto: string): EdicionCarrito | null {
  const t = normalizar(texto);
  if (t.includes('?') || AGREGA.test(t) || PREGUNTA.test(t)) return null;
  if (QUITA.test(t) && /\bpizza\b|\b(la|el) \d\b/.test(t)) {
    return { tipo: 'quitar', selector: selectorDe(t) };
  }
  const tamano = tamanoPedido(t);
  if (!tamano || !(CAMBIA.test(t) || TODAS.test(t))) return null;
  return { tipo: 'tamano', tamano, selector: selectorDe(t) };
}

/** El último tamaño nombrado, con el nombre que lleva en el catálogo. */
function tamanoPedido(t: string): string | null {
  const ultimo = [...t.matchAll(TAMANO)].map((m) => m[1]).at(-1);
  if (!ultimo) return null;
  if (ultimo.startsWith('personal')) return 'Personal';
  return ultimo.startsWith('mediana') ? 'Mediana' : 'Grande';
}

function sabor(i: ItemCarritoResuelto): string {
  return normalizar(i.productoNombre).replace(/^pizza (de )?/, '');
}

function enLista(pizzas: ItemCarritoResuelto[]): string {
  return pizzas
    .map((p, n) => `${n + 1}. ${p.productoNombre} (${p.varianteNombre})`)
    .join('\n');
}

function objetivos(
  pizzas: ItemCarritoResuelto[],
  selector: SelectorPizza,
): ItemCarritoResuelto[] | null {
  if (selector.numero !== null) {
    const una = pizzas.at(selector.numero - 1);
    return una ? [una] : null;
  }
  if (selector.todas) return pizzas;
  const porSabor = pizzas.filter((p) => selector.texto.includes(sabor(p)));
  if (porSabor.length > 0) return porSabor;
  return pizzas.length === 1 ? pizzas : null;
}

const PREGUNTA_CUAL = (pizzas: ItemCarritoResuelto[]): string =>
  `¿Cuál pizza? Dime el número o "las dos":\n${enLista(pizzas)}`;

/** Aplica la edición al carrito; nada se guarda acá. */
export function aplicarEdicionCarrito(
  edicion: EdicionCarrito,
  carrito: ItemCarritoPendiente[],
  resueltos: ItemCarritoResuelto[],
  productos: ProductoDto[],
): ResultadoEdicion {
  const pizzas = pizzasDelCarrito(resueltos);
  if (pizzas.length === 0) return { ok: false, texto: '' };
  const elegidas = objetivos(pizzas, edicion.selector);
  if (!elegidas) return { ok: false, texto: PREGUNTA_CUAL(pizzas) };
  return edicion.tipo === 'quitar'
    ? quitar(elegidas, pizzas, carrito, resueltos)
    : cambiarTamano(edicion.tamano, elegidas, {
        pizzas,
        carrito,
        resueltos,
        productos,
      });
}

function quitar(
  elegidas: ItemCarritoResuelto[],
  pizzas: ItemCarritoResuelto[],
  carrito: ItemCarritoPendiente[],
  resueltos: ItemCarritoResuelto[],
): ResultadoEdicion {
  if (elegidas.length >= pizzas.length) {
    return {
      ok: false,
      texto:
        'Esa es la única pizza del pedido 🙏 Si quieres empezar de nuevo, escribe *cancelar*.',
    };
  }
  const ids = new Set(elegidas.map((p) => p.varianteId));
  const quedan = pizzas.filter((p) => !ids.has(p.varianteId));
  // Los adicionales de un tamaño que ya no tiene pizza se van con ella.
  const tamanosQueQuedan = new Set(quedan.map((p) => p.varianteNombre));
  const sueltos = new Set(
    resueltos
      .filter(
        (i) =>
          esAdicional(i.productoNombre) &&
          !tamanosQueQuedan.has(i.varianteNombre),
      )
      .map((i) => i.varianteId),
  );
  return {
    ok: true,
    carrito: carrito.filter(
      (i) => !ids.has(i.varianteId) && !sueltos.has(i.varianteId),
    ),
    aviso: `Listo ✅ Quité ${elegidas.map((p) => p.productoNombre).join(' y ')} del pedido.`,
  };
}

interface ContextoEdicion {
  pizzas: ItemCarritoResuelto[];
  carrito: ItemCarritoPendiente[];
  resueltos: ItemCarritoResuelto[];
  productos: ProductoDto[];
}

const TEXTO_MITAD_NO_CAMBIA =
  'La pizza mitad y mitad no la puedo cambiar de tamaño por aquí 🙏 Dime los dos sabores y el tamaño y la cotizo de nuevo.';
const TEXTO_ADICIONALES_MEZCLADOS =
  'Con adicionales de distinto tamaño no lo cambio solo 🙏 Escribe *humano* y te ayuda una persona.';

/** variante vieja → variante nueva de cada pizza; texto si alguna no viene en ese tamaño. */
function variantesNuevas(
  tamano: string,
  cambian: ItemCarritoResuelto[],
  productos: ProductoDto[],
): Map<string, string> | string {
  const nuevas = new Map<string, string>();
  for (const pizza of cambian) {
    const producto = productos.find((p) =>
      p.variantes.some((v) => v.id === pizza.varianteId),
    );
    const variante = producto && varianteParaTamano(producto, tamano);
    if (!variante)
      return `${pizza.productoNombre} no viene en tamaño ${tamano} 😕`;
    nuevas.set(pizza.varianteId, variante.id);
  }
  return nuevas;
}

function cambiarTamano(
  tamano: string,
  elegidas: ItemCarritoResuelto[],
  ctx: ContextoEdicion,
): ResultadoEdicion {
  const cambian = elegidas.filter(
    (p) => p.varianteNombre.toLowerCase() !== tamano.toLowerCase(),
  );
  if (cambian.length === 0) {
    return { ok: false, texto: `Ya está en tamaño ${tamano} 🍕` };
  }
  const esMitad = cambian.some((p) =>
    ctx.carrito.some((i) => i.varianteId === p.varianteId && i.varianteMitadId),
  );
  if (esMitad) return { ok: false, texto: TEXTO_MITAD_NO_CAMBIA };
  const nuevas = variantesNuevas(tamano, cambian, ctx.productos);
  if (typeof nuevas === 'string') return { ok: false, texto: nuevas };
  const adicionales = remapearAdicionales(tamano, cambian, ctx);
  if (adicionales === null) {
    return { ok: false, texto: TEXTO_ADICIONALES_MEZCLADOS };
  }
  let resultado = ctx.carrito;
  for (const [antes, despues] of new Map([...nuevas, ...adicionales])) {
    const item = ctx.carrito.find((i) => i.varianteId === antes);
    if (!item) continue;
    resultado = sumarAlCarrito(
      resultado.filter((i) => i.varianteId !== antes),
      despues,
      item.cantidad,
    );
  }
  return {
    ok: true,
    carrito: resultado,
    aviso: `Listo ✅ Pasé a tamaño *${tamano}*: ${cambian.map((p) => p.productoNombre).join(' y ')}.`,
  };
}

/** Los adicionales cambian de tamaño con su pizza; null si no se sabe de cuál es cada uno. */
function remapearAdicionales(
  tamano: string,
  cambian: ItemCarritoResuelto[],
  ctx: ContextoEdicion,
): Map<string, string> | null {
  const mapa = new Map<string, string>();
  const viejos = new Set(cambian.map((p) => p.varianteNombre));
  const ids = new Set(cambian.map((p) => p.varianteId));
  const catalogo = adicionalesDeCatalogo(ctx.productos);
  for (const item of ctx.resueltos.filter((i) =>
    esAdicional(i.productoNombre),
  )) {
    if (!viejos.has(item.varianteNombre)) continue;
    // Una pizza que no cambia comparte ese tamaño: no se sabe a cuál pertenece.
    const compartido = ctx.pizzas.some(
      (p) => !ids.has(p.varianteId) && p.varianteNombre === item.varianteNombre,
    );
    if (compartido) return null;
    const producto = catalogo.find((a) =>
      a.variantes.some((v) => v.id === item.varianteId),
    );
    const variante = producto && varianteParaTamano(producto, tamano);
    if (!variante) return null;
    mapa.set(item.varianteId, variante.id);
  }
  return mapa;
}
