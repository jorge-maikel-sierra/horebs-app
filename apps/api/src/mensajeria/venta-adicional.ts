import type {
  ItemCarritoResuelto,
  ProductoDto,
} from '../catalog/catalog.service';
import { pizzasDelCarrito } from './adicionales';
import { BOTON } from './checkout-whatsapp';
import type { BotonRespuesta } from './mensajes-interactivos';
import { pesos } from './resumen-pedido';

/**
 * Venta adicional del checkout (plan de enero 2027): a quien arma un pedido
 * con pizza y sin bebida se le ofrece una, con su precio real de la base,
 * una sola vez. Con pizza mediana o grande (o varias pizzas) va la de 1,5 L;
 * con una sola personal, la de 400 ml. En diciembre el ticket promedio fue de
 * unos $46.900 y salieron 85 Coca-Cola de 1,5 L en 534 pedidos.
 */

const PRODUCTO_BEBIDAS = 'bebidas';
const BEBIDA_PARA_COMPARTIR = 'coca-cola1.5l';
const BEBIDA_PERSONAL = 'coca-cola400ml';
const TAMANO_PERSONAL = 'personal';

export interface BebidaSugerida {
  varianteId: string;
  nombre: string;
  precio: number;
}

function clave(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '');
}

function yaTieneBebidaOCombo(items: ItemCarritoResuelto[]): boolean {
  return items.some(
    (i) =>
      clave(i.productoNombre) === PRODUCTO_BEBIDAS ||
      /^combo\b/i.test(i.productoNombre.trim()),
  );
}

/** La bebida que se ofrece para ese carrito; null si no aplica. */
export function bebidaSugerida(
  items: ItemCarritoResuelto[],
  productos: ProductoDto[],
): BebidaSugerida | null {
  const pizzas = pizzasDelCarrito(items);
  if (pizzas.length === 0 || yaTieneBebidaOCombo(items)) return null;
  const unidades = pizzas.reduce((suma, p) => suma + p.cantidad, 0);
  const soloUnaPersonal =
    unidades === 1 && clave(pizzas[0].varianteNombre) === TAMANO_PERSONAL;
  const buscada = soloUnaPersonal ? BEBIDA_PERSONAL : BEBIDA_PARA_COMPARTIR;
  const bebidas = productos.find((p) => clave(p.nombre) === PRODUCTO_BEBIDAS);
  const variante = bebidas?.variantes.find((v) => clave(v.nombre) === buscada);
  if (!variante) return null;
  return {
    varianteId: variante.id,
    nombre: variante.nombre,
    precio: variante.precio_oferta ?? variante.precio,
  };
}

export function textoOfertaBebida(bebida: BebidaSugerida): string {
  return `¿Le sumamos una ${bebida.nombre} por ${pesos(bebida.precio)}? 🥤`;
}

export function textoBebidaAgregada(bebida: BebidaSugerida): string {
  return `Listo ✅ Agregué una ${bebida.nombre} (${pesos(bebida.precio)}).`;
}

export const TEXTO_SIN_BEBIDA = 'Listo, sin bebida 👍';

export const BOTONES_BEBIDA: BotonRespuesta[] = [
  { id: BOTON.bebidaSi, titulo: '🥤 Sí, agrégala' },
  { id: BOTON.bebidaNo, titulo: 'No, gracias' },
];
