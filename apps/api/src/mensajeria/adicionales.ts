import type {
  ItemCarritoResuelto,
  ProductoDto,
  VarianteProductoDto,
} from '../catalog/catalog.service';
import type { ItemCarritoPendiente } from './conversaciones.tipos';

/**
 * Los adicionales (borde de queso, jamón, pimentón…) son productos normales
 * del catálogo, uno por adicional, con una variante por tamaño de pizza
 * (Personal $5.000, Mediana $9.000, Grande $12.000). Así el total, el pedido y
 * el comprobante los suman sin lógica aparte; el precio sale de la base.
 */
export const PREFIJO_ADICIONAL = 'Adicional: ';

const TAMANOS_PIZZA = new Set(['personal', 'mediana', 'grande']);

function normalizar(texto: string): string {
  return texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
}

export function esAdicional(productoNombre: string): boolean {
  return productoNombre.startsWith(PREFIJO_ADICIONAL);
}

/** "Adicional: Borde de queso" → "Borde de queso". */
export function nombreCortoAdicional(productoNombre: string): string {
  return esAdicional(productoNombre)
    ? productoNombre.slice(PREFIJO_ADICIONAL.length)
    : productoNombre;
}

/** Las pizzas del carrito (con su tamaño): a ellas se les pega el adicional. */
export function pizzasDelCarrito(
  items: ItemCarritoResuelto[],
): ItemCarritoResuelto[] {
  return items.filter(
    (i) =>
      i.conTamanos &&
      !esAdicional(i.productoNombre) &&
      TAMANOS_PIZZA.has(normalizar(i.varianteNombre)),
  );
}

export function adicionalesDeCatalogo(productos: ProductoDto[]): ProductoDto[] {
  return productos.filter(
    (p) => esAdicional(p.nombre) && p.variantes.length > 0,
  );
}

/** La variante del adicional con el mismo tamaño que la pizza; null si no hay. */
export function varianteParaTamano(
  adicional: ProductoDto,
  tamano: string,
): VarianteProductoDto | null {
  const buscado = normalizar(tamano);
  return (
    adicional.variantes.find((v) => normalizar(v.nombre) === buscado) ?? null
  );
}

/** Suma `cantidad` de la variante al carrito, juntándola si ya estaba. */
export function sumarAlCarrito(
  carrito: ItemCarritoPendiente[],
  varianteId: string,
  cantidad = 1,
): ItemCarritoPendiente[] {
  const existe = carrito.some((i) => i.varianteId === varianteId);
  if (!existe) return [...carrito, { varianteId, cantidad }];
  return carrito.map((i) =>
    i.varianteId === varianteId ? { ...i, cantidad: i.cantidad + cantidad } : i,
  );
}

const AGREGA_ANTES_DEL_NOMBRE =
  /\b(adicional(es)?|extra|con|agrega(r|me|le)?|anade|anadir|ponle|ponme)( (de|del|un|una|el|la|mas))?$/;

function nombreAparece(texto: string, nombre: string): boolean {
  const inicio = texto.indexOf(nombre);
  if (inicio < 0) return false;
  const siguiente = texto.charAt(inicio + nombre.length);
  const termina = !/[a-z0-9]/.test(siguiente);
  return termina && AGREGA_ANTES_DEL_NOMBRE.test(texto.slice(0, inicio).trim());
}

/**
 * El adicional que el cliente escribió ("con borde de queso", "agrégame
 * pepperoni"). Exige una palabra que agrega justo antes del nombre, y descarta
 * lo que nombra una pizza ("una pizza ranchera con piña" es otro pedido).
 */
export function adicionalMencionado(
  texto: string,
  adicionales: ProductoDto[],
): ProductoDto | null {
  const t = normalizar(texto);
  if (/\bpizza\b/.test(t)) return null;
  return (
    adicionales.find((a) =>
      nombreAparece(t, normalizar(nombreCortoAdicional(a.nombre))),
    ) ?? null
  );
}

// "Si ya" / "sí, listo" (3 dic 2026) también cierra: el sí confirma que ya terminó.
export function respuestaEsNo(texto: string): boolean {
  return /^(no|nop|nada|listo|ya|seguir|continuar|eso es todo|asi esta bien)\b/.test(
    normalizar(texto).replace(/^sii?,? /, ''),
  );
}

/**
 * En el paso de adicionales el cliente escribe solo los nombres ("Queso y
 * jamón", 3 dic 2026): ahí no hace falta "con" ni "agrega" antes. Admite el
 * plural ("champiñones") y descarta lo que nombra una pizza.
 */
export function adicionalesNombrados(
  texto: string,
  adicionales: ProductoDto[],
): ProductoDto[] {
  const t = normalizar(texto);
  // "¿cuánto vale el borde?" pregunta, no elige.
  if (/\bpizza\b|\?|\b(cuanto|cuesta|vale|valen|precio)\b/.test(t)) return [];
  return adicionales.filter((a) => {
    const nombre = normalizar(nombreCortoAdicional(a.nombre));
    // "pimentón", "cebolla", "borde": la primera palabra basta.
    return [nombre, nombre.split(' ')[0]].some((n) => palabraEn(t, n));
  });
}

/** `palabra` aparece entera en `t`, con o sin plural. */
function palabraEn(t: string, palabra: string): boolean {
  const inicio = t.indexOf(palabra);
  if (inicio < 0 || /[a-z0-9]/.test(t.charAt(inicio - 1))) return false;
  return /^(s|es)?(?![a-z0-9])/.test(t.slice(inicio + palabra.length));
}

/** Lo que escribió el cliente: en el paso basta el nombre; fuera, hace falta "con …". */
export function adicionalesElegidos(
  texto: string,
  adicionales: ProductoDto[],
  enElPaso: boolean,
): ProductoDto[] {
  if (enElPaso) return adicionalesNombrados(texto, adicionales);
  const mencionado = adicionalMencionado(texto, adicionales);
  return mencionado ? [mencionado] : [];
}

export const TEXTO_ADICIONAL_NO_RECONOCIDO =
  'Ese no lo tenemos como adicional 😕 Estos son los que hay:';

const MAX_PALABRAS_ELECCION = 4;

/** Un texto corto sin pregunta, en el paso de adicionales, quiere ser un adicional. */
export function pareceEleccion(texto: string): boolean {
  const t = normalizar(texto);
  return (
    !t.includes('?') &&
    t.split(/\s+/).filter(Boolean).length <= MAX_PALABRAS_ELECCION
  );
}

// "bnas noches" o "grande" en el paso de adicionales no son un adicional: el
// 6 dic 2026 una clienta volvió 2 horas después y recibió dos veces "Ese no
// lo tenemos como adicional". Se le vuelve a hacer la pregunta del paso.
// El 10 dic 2026 una clienta contestó "Por favor" y "Mi pedido" al recordatorio
// de carrito y recibió dos veces lo mismo: tampoco son adicionales.
const RETOMA_DEL_PASO =
  /^(hola|ola|buenas|bnas|bns|buenos|buen dia|buenas noches|buenas tardes|hey|personal|mediana|grande|por ?favor|porfa|mi pedido|el pedido|pedido|quiero (mi|el) pedido|mi carrito)\b/;

// El 13 y 14 dic 2026 el paso se tragó "Humano", "Cuanto es la cuenta", la
// dirección, el nombre y el teléfono con "Ese no lo tenemos como adicional":
// 7 chats, dos sin pedido. Lo que habla de otra cosa se deja pasar.
const AJENO_AL_PASO =
  /\b(humano|persona|asesor|agente|alguien|operador|cuanto|cuanta|cuantos|cuantas|donde|como|cuando|que|cual|cuales|quien|porque|cuenta|total|domicilio|precio|horario|ubicad\w*|direccion|demora\w*|tarda\w*|gracias|disculp\w*|calle|cl|carrera|cra|kr|cr|barrio|diagonal|transversal|avenida|av|pedido|cancelar|par el|por (el|la|los|las)|cerca|frente|batallon|exito|viva)\b|#|\d{4,}/;

/** Habla de otra cosa (una pregunta, la dirección, un teléfono, "humano"): no es un adicional mal escrito. */
export function esAjenoAlPaso(texto: string): boolean {
  return AJENO_AL_PASO.test(normalizar(texto));
}

export function esRetomaDelPaso(texto: string): boolean {
  return RETOMA_DEL_PASO.test(normalizar(texto));
}

export function respuestaEsSi(texto: string): boolean {
  return /^(si|sii|claro|dale|ok|quiero|agregar)\b/.test(normalizar(texto));
}

const MENCIONA_ADICIONAL = /\b(adicional(es)?|extras?|borde)\b/;
// "¿Hay algún descuento adicional para pedidos grandes?" (1 dic 2026) usa
// "adicional" como adjetivo y recibió los precios de los adicionales.
const HABLA_DE_DESCUENTO =
  /\b(descuentos?|promo\w*|cupon\w*|ofertas?|rebajas?|gratis)\b/;
const PIDE_PRECIO_O_LISTA =
  /\b(precio|precios|cuanto|cuesta|cuestan|vale|valen|valor|costo|cobran|cobra|que|cuales|tienen|manejan|hay|venden|ofrecen)\b/;

/**
 * El cliente pregunta por los adicionales o por lo que cuestan ("¿cuánto vale
 * el borde de queso?", "¿qué adicionales tienen?"). Se contesta con una
 * respuesta fija armada con los precios de la base: el modelo ya inventó un
 * rango ("entre $6.000 y $8.000") cuando se le dejó contestar. Con la palabra
 * "pizza" es un pedido y sigue su camino normal.
 */
export function esPreguntaDeAdicionales(texto: string): boolean {
  const t = normalizar(texto);
  return (
    !/\bpizza\b/.test(t) &&
    !HABLA_DE_DESCUENTO.test(t) &&
    MENCIONA_ADICIONAL.test(t) &&
    PIDE_PRECIO_O_LISTA.test(t)
  );
}

function precioDe(variante: VarianteProductoDto): number {
  return variante.precio_oferta ?? variante.precio;
}

function pesosCO(valor: number): string {
  return `$${valor.toLocaleString('es-CO')}`;
}

/** Tamaño → precio, si todos los adicionales cuestan lo mismo en ese tamaño. */
function preciosPorTamano(
  adicionales: ProductoDto[],
): Map<string, number> | null {
  const porTamano = new Map<string, Set<number>>();
  for (const a of adicionales) {
    for (const v of a.variantes) {
      porTamano.set(
        v.nombre,
        (porTamano.get(v.nombre) ?? new Set<number>()).add(precioDe(v)),
      );
    }
  }
  if ([...porTamano.values()].some((precios) => precios.size > 1)) return null;
  return new Map(
    [...porTamano].map(([tamano, precios]) => [tamano, [...precios][0]]),
  );
}

/**
 * Qué adicionales hay y cuánto cuestan según el tamaño de la pizza, con los
 * precios de la base. null si no hay adicionales cargados.
 */
export function textoAdicionales(productos: ProductoDto[]): string | null {
  const adicionales = adicionalesDeCatalogo(productos);
  if (adicionales.length === 0) return null;
  const nombres = adicionales
    .map((a) => nombreCortoAdicional(a.nombre).toLowerCase())
    .join(', ');
  const unicos = preciosPorTamano(adicionales);
  const precios = unicos
    ? [...unicos]
        .sort(([, a], [, b]) => a - b)
        .map(([tamano, precio]) => `${tamano} ${pesosCO(precio)}`)
        .join(', ')
    : adicionales
        .map(
          (a) =>
            `${nombreCortoAdicional(a.nombre)}: ${a.variantes
              .map((v) => `${v.nombre} ${pesosCO(precioDe(v))}`)
              .join(', ')}`,
        )
        .join('. ');
  return `Los adicionales se cobran según el tamaño de la pizza: ${precios}. Tenemos: ${nombres}. Dime cuál quieres y se lo agrego a tu pizza 🍕`;
}
