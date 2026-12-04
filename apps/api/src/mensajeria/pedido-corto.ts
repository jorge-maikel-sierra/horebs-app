import type { ProductoDto } from '../catalog/catalog.service';
import { MAX_CANTIDAD_ITEM } from './opciones-social';
import { medidaDe, MEDIDAS_TAMANO, type MedidaTamano } from './tamanos-pizza';
import { productoEnContexto } from './texto-producto';

/**
 * "1 grande", "una mediana", "dame 2 personales", "la grande por favor": el
 * cliente pide un tamaño sin nombrar el sabor, justo después de que el bot le
 * mostró un producto. En Messenger (dic 2026) el bot contestó "¿de qué
 * sabor?" tras la tarjeta de la Horebs Especial y el cliente se fue.
 */
export interface PedidoCorto {
  medida: MedidaTamano;
  cantidad: number;
}

export interface PedidoCortoResuelto {
  producto: ProductoDto;
  varianteId: string;
  cantidad: number;
}

// La posición es el número: "tres" → 3.
const NUMEROS_ESCRITOS = [
  'cero',
  'uno',
  'dos',
  'tres',
  'cuatro',
  'cinco',
  'seis',
];
const ARTICULOS_DE_UNO = new Set(['un', 'una']);

// Palabras de relleno al principio ("sí, dame…") y de cortesía al final.
const RELLENO_INICIAL = new Set([
  'quiero',
  'dame',
  'deme',
  'regalame',
  'mandame',
  'enviame',
  'me',
  'das',
  'regalas',
  'mandas',
  'si',
  'dale',
  'ok',
  'listo',
  'entonces',
  'bueno',
]);
const CORTESIA_FINAL = new Set([
  'por',
  'favor',
  'porfa',
  'porfavor',
  'plis',
  'pls',
  'gracias',
]);
// Lo único que puede ir entre la cantidad y el tamaño ("una pizza de tamaño
// grande"). Todo el mensaje tiene que ser el pedido: "¿cuántas porciones
// trae la grande?" o "una grande y una mediana" no entran.
const ENTRE_CANTIDAD_Y_TAMANO = new Set([
  'la',
  'las',
  'pizza',
  'pizzas',
  'de',
  'tamano',
]);

function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** "3" o "tres" → 3; null si no es un número. */
function leerNumero(palabra: string): number | null {
  if (/^\d{1,2}$/.test(palabra)) return Number(palabra);
  if (ARTICULOS_DE_UNO.has(palabra)) return 1;
  const escrito = NUMEROS_ESCRITOS.indexOf(palabra);
  return escrito > 0 ? escrito : null;
}

function medidaDePalabra(palabra: string): MedidaTamano | undefined {
  return MEDIDAS_TAMANO.find((m) => {
    const nombre = normalizar(m.nombre);
    return [nombre, `${nombre}s`, `${nombre}es`].includes(palabra);
  });
}

/** Quita el relleno de las puntas; lo que queda tiene que ser el pedido. */
function nucleo(texto: string): string[] {
  const palabras = normalizar(texto).split(' ');
  let inicio = 0;
  let fin = palabras.length;
  while (inicio < fin && RELLENO_INICIAL.has(palabras.at(inicio) ?? ''))
    inicio++;
  while (fin > inicio && CORTESIA_FINAL.has(palabras.at(fin - 1) ?? '')) fin--;
  return palabras.slice(inicio, fin);
}

/** El tamaño y la cantidad de "2 medianas"; null si el mensaje es otra cosa. */
export function leerPedidoCorto(texto: string): PedidoCorto | null {
  const palabras = nucleo(texto);
  const medida = medidaDePalabra(palabras.at(-1) ?? '');
  if (!medida) return null;
  const antes = palabras.slice(0, -1);
  const numero = antes.length > 0 ? leerNumero(antes[0]) : null;
  const relleno = numero === null ? antes : antes.slice(1);
  if (!relleno.every((p) => ENTRE_CANTIDAD_Y_TAMANO.has(p))) return null;
  const cantidad = numero ?? 1;
  if (cantidad < 1 || cantidad > MAX_CANTIDAD_ITEM) return null;
  return { medida, cantidad };
}

/**
 * El pedido corto aplicado al producto del que se viene hablando (el único
 * nombrado en los últimos mensajes del bot). null si no es un pedido corto,
 * no hay un producto claro o ese producto no tiene ese tamaño.
 */
export function resolverPedidoCorto(
  texto: string,
  mensajesBot: string[],
  productos: ProductoDto[],
): PedidoCortoResuelto | null {
  const pedido = leerPedidoCorto(texto);
  if (!pedido) return null;
  const producto = productoEnContexto(mensajesBot, productos);
  const variante = producto?.variantes.find(
    (v) => medidaDe(v.nombre)?.nombre === pedido.medida.nombre,
  );
  if (!producto || !variante) return null;
  return { producto, varianteId: variante.id, cantidad: pedido.cantidad };
}
