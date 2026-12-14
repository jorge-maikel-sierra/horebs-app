import type {
  CategoriaDto,
  ProductoDto,
  VarianteProductoDto,
} from '../catalog/catalog.service';
import {
  buscarProductoUnico,
  elegirVariante,
  nombraTamano,
} from './busqueda-productos';
import { pesos } from './resumen-pedido';

/**
 * Pizza mitad y mitad: en cualquier tamaño el cliente puede pedir dos sabores
 * distintos y siempre se cobra el de mayor valor. Todo sale del catálogo, sin
 * que el modelo compare ni calcule precios.
 */

export interface PedidoMitadYMitad {
  sabor1: string;
  sabor2: string;
  /** "personal", "mediana" o "grande"; null si el cliente no lo dijo. */
  tamano: string | null;
}

const texto = (valor: unknown): string =>
  typeof valor === 'string' ? valor.trim() : '';

/** Argumentos de la herramienta cotizar_pizza_mitad_y_mitad. */
export function pedidoMitadDeHerramienta(
  argumentos: Record<string, unknown>,
): PedidoMitadYMitad {
  return {
    sabor1: texto(argumentos.sabor_1),
    sabor2: texto(argumentos.sabor_2),
    tamano: texto(argumentos.tamano) || null,
  };
}

/** Ítem de calcular_pedido con `segundo_sabor`: `producto` es el primer sabor. */
export function pedidoMitadDeItem(
  item: Record<string, unknown>,
): PedidoMitadYMitad {
  return {
    sabor1: texto(item.producto),
    sabor2: texto(item.segundo_sabor),
    tamano: texto(item.tamano) || null,
  };
}

const sinTildes = (valor: string): string =>
  valor.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

// Cómo dice un cliente cada tamaño: el nombre, los cm o las porciones.
const FORMAS_DE_DECIR_TAMANO: [string, RegExp][] = [
  ['personal', /\b(personal|individual|24 ?(cm|centimetros)|6 porciones)\b/],
  ['mediana', /\b(mediana|mediano|media|30 ?(cm|centimetros)|8 porciones)\b/],
  ['grande', /\b(grande|40 ?(cm|centimetros)|12 porciones)\b/],
];

/**
 * El tamaño que el modelo mandó lo tiene que haber dicho el cliente. El 1 dic
 * 2026 el modelo recomendó "mediana o personal", el cliente nunca eligió, y se
 * le cotizó una mediana. Sin tamaño, o con uno que no se reconoce, no se juzga:
 * `armarMitadYMitad` lo trata.
 */
export function tamanoDichoPorCliente(
  tamano: string | null,
  mensajesDelCliente: string[],
): boolean {
  const pedido = sinTildes(tamano ?? '');
  const forma = FORMAS_DE_DECIR_TAMANO.find(([nombre]) =>
    pedido.includes(nombre),
  );
  if (!forma) return true;
  return mensajesDelCliente.some((m) => forma[1].test(sinTildes(m)));
}

export type MitadYMitad =
  | {
      ok: true;
      /** Variante del sabor más caro: es la que se cobra y se guarda. */
      variante: VarianteProductoDto;
      /** La variante de la otra mitad: no se cobra, pero el inventario la descuenta. */
      varianteMitad: VarianteProductoDto;
      precio: number;
      /** Para que el modelo se lo explique al cliente. */
      texto: string;
      /** Para dejar escrito en el pedido qué lleva la pizza. */
      nota: string;
    }
  | { ok: false; error: string };

/** Productos de las categorías cuyo nombre empieza por "pizza". */
export function esPizzaPorCategoria(
  categorias: CategoriaDto[],
): (producto: ProductoDto) => boolean {
  const ids = new Set(
    categorias
      .filter((c) => c.nombre.trim().toLowerCase().startsWith('pizza'))
      .map((c) => c.id),
  );
  return (producto) => ids.has(producto.categoria_id);
}

interface Sabor {
  producto: ProductoDto;
  variante: VarianteProductoDto;
  precio: number;
}

function elegirSabor(
  nombreBuscado: string,
  tamano: string,
  productos: ProductoDto[],
  esPizza: (producto: ProductoDto) => boolean,
): Sabor | string {
  const { encontrado, error } = buscarProductoUnico(nombreBuscado, productos);
  if (error) return error;
  if (!encontrado || !esPizza(encontrado)) {
    return `"${nombreBuscado}" no es una pizza: el mitad y mitad es solo entre pizzas.`;
  }
  const variante = elegirVariante(encontrado, tamano);
  // elegirVariante da la única variante de un producto aunque no sea la del
  // tamaño pedido; una pizza que no viene en ese tamaño no puede cobrarse.
  if (!variante || !nombraTamano(variante, tamano)) {
    return `${encontrado.nombre} no viene en tamaño ${tamano}.`;
  }
  return {
    producto: encontrado,
    variante,
    precio: variante.precio_oferta ?? variante.precio,
  };
}

export function armarMitadYMitad(
  pedido: PedidoMitadYMitad,
  productos: ProductoDto[],
  esPizza: (producto: ProductoDto) => boolean,
): MitadYMitad {
  const tamano = pedido.tamano?.trim();
  if (!tamano) {
    return {
      ok: false,
      error:
        'Falta el tamaño de la pizza mitad y mitad: preguntale al cliente si la quiere personal, mediana o grande.',
    };
  }
  const primero = elegirSabor(pedido.sabor1, tamano, productos, esPizza);
  if (typeof primero === 'string') return { ok: false, error: primero };
  const segundo = elegirSabor(pedido.sabor2, tamano, productos, esPizza);
  if (typeof segundo === 'string') return { ok: false, error: segundo };

  if (primero.producto.id === segundo.producto.id) {
    return {
      ok: false,
      error: `Los dos sabores tienen que ser distintos: ${primero.producto.nombre} dos veces es una pizza normal.`,
    };
  }

  const cobrado = segundo.precio > primero.precio ? segundo : primero;
  const nombres = `${primero.producto.nombre} y mitad ${segundo.producto.nombre}`;
  const tamanoNombre = cobrado.variante.nombre;
  return {
    ok: true,
    variante: cobrado.variante,
    varianteMitad: (cobrado === primero ? segundo : primero).variante,
    precio: cobrado.precio,
    texto:
      `Pizza ${tamanoNombre} mitad ${nombres}: ${pesos(cobrado.precio)}. ` +
      `Se cobra el sabor de mayor valor (${primero.producto.nombre}: ${pesos(primero.precio)}; ` +
      `${segundo.producto.nombre}: ${pesos(segundo.precio)}). Vale para cualquier tamaño.`,
    nota:
      `Pizza ${tamanoNombre} mitad ${nombres}. ` +
      `Se cobra el sabor de mayor valor: ${cobrado.producto.nombre}, ${pesos(cobrado.precio)}.`,
  };
}

const TAMANOS_PIZZA = ['personal', 'mediana', 'grande'];

/**
 * Cuando el cliente no dijo el tamaño, el sistema le manda el precio del
 * mitad y mitad en cada tamaño (del catálogo) y le pregunta cuál quiere, para
 * que el modelo no recomiende uno ni escriba precios por su cuenta.
 */
export function cotizarMitadPorTamano(
  pedido: PedidoMitadYMitad,
  productos: ProductoDto[],
  esPizza: (producto: ProductoDto) => boolean,
): { ok: true; texto: string } | { ok: false; error: string } {
  const armados = TAMANOS_PIZZA.map((tamano) =>
    armarMitadYMitad({ ...pedido, tamano }, productos, esPizza),
  );
  const lineas = armados.flatMap((r) =>
    r.ok ? [`- ${r.variante.nombre}: ${pesos(r.precio)}`] : [],
  );
  if (lineas.length === 0) {
    const primero = armados[0];
    return { ok: false, error: primero.ok ? '' : primero.error };
  }
  const sabores = buscarNombres(pedido, productos);
  return {
    ok: true,
    texto:
      `Pizza mitad ${sabores}, se cobra el sabor de mayor valor:\n` +
      `${lineas.join('\n')}\n¿De qué tamaño la quieres? 🍕`,
  };
}

function buscarNombres(
  pedido: PedidoMitadYMitad,
  productos: ProductoDto[],
): string {
  const nombre = (buscado: string): string =>
    buscarProductoUnico(buscado, productos).encontrado?.nombre ?? buscado;
  return `${nombre(pedido.sabor1)} y mitad ${nombre(pedido.sabor2)}`;
}
