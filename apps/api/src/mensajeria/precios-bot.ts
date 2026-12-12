import type { ProductoDto } from '../catalog/catalog.service';
import { esAdicional } from './adicionales';
import { buscarProductoUnico } from './busqueda-productos';
import { PREFIJO_COMBO } from './checkout-whatsapp';
import { normalizarConsulta } from './intenciones-whatsapp';
import { montoDe } from './monto-bot';
import type { BotonRespuesta } from './mensajes-interactivos';
import { pesos } from './resumen-pedido';
import {
  MEDIDAS_TAMANO,
  medidasPedidas,
  pideTamanoFamiliar,
  tamanosMencionados,
} from './tamanos-pizza';

/** Textos de precios armados solo con lo que hay en el catálogo. */

const TAMANOS = MEDIDAS_TAMANO.map((m) => m.nombre);
const MAX_BOTONES = 3;
// Quitadas estas palabras, un "precio" a secas no nombra nada.
const RELLENO =
  /\b(q|que|cual|cuales|por|cuanto|sale|salen|vale|valen|cuesta|cuestan|costo|costos|rango|precio|precios|valor|el|la|las|los|de|del|tiene|tienen|me|regala|regalas|favor|porfa|es|y|a|como|son|restaurante|negocio|buenas|noches|tardes|hola)\b|[?.!]/g;

/** "Valor", "¿precio?": no nombra producto, tamaño ni monto. */
export function esPreguntaSuelta(consulta: string): boolean {
  return normalizarConsulta(consulta).replace(RELLENO, '').trim() === '';
}

export function precioDe(v: ProductoDto['variantes'][number]): number {
  return v.precio_oferta ?? v.precio;
}

export function comboDe(productos: ProductoDto[]): ProductoDto | null {
  return (
    productos.find((p) => /^combo\b/i.test(p.nombre) && p.variantes.length) ??
    null
  );
}

function rangoDeTamano(
  productos: ProductoDto[],
  tamano: string,
): string | null {
  const precios = productos
    .filter((p) => !esAdicional(p.nombre))
    .flatMap((p) => p.variantes)
    .filter((v) => v.nombre.toLowerCase() === tamano.toLowerCase())
    .map(precioDe);
  if (precios.length === 0) return null;
  const min = Math.min(...precios);
  const max = Math.max(...precios);
  const rango = min === max ? pesos(min) : `de ${pesos(min)} a ${pesos(max)}`;
  return `• ${tamano}: ${rango}`;
}

function lineaCombo(productos: ProductoDto[]): string | null {
  const combo = comboDe(productos);
  if (!combo) return null;
  return `🔥 ${combo.nombre}: ${pesos(Math.min(...combo.variantes.map(precioDe)))}`;
}

/**
 * "Personal: de $15.000 a $26.000…" de los tamaños preguntados (todos si no
 * nombró ninguno); el combo, que es personal, solo si va la personal. null si
 * no hay pizzas.
 */
export function textoPreciosGenerales(
  productos: ProductoDto[],
  consulta = '',
): string | null {
  const tamanos = medidasPedidas(consulta).map((m) => m.nombre);
  const rangos = tamanos
    .map((t) => rangoDeTamano(productos, t))
    .filter((l) => l !== null);
  if (rangos.length === 0) return null;
  return [
    pideTamanoFamiliar(consulta)
      ? 'No manejamos tamaño familiar: la más grande es la Grande, de 12 porciones y 40 cm 🍕'
      : null,
    'Precios de nuestras pizzas según el sabor 🍕',
    ...rangos,
    tamanos.includes('Personal') ? lineaCombo(productos) : null,
  ]
    .filter((l) => l !== null)
    .join('\n');
}

function textoPreciosProducto(producto: ProductoDto, consulta: string): string {
  const pedidos = tamanosMencionados(consulta).map((m) => m.nombre);
  const nombradas = producto.variantes.filter((v) =>
    pedidos.some((t) => t === v.nombre),
  );
  const lineas = (nombradas.length ? nombradas : producto.variantes).map(
    (v) => `• ${v.nombre}: ${pesos(precioDe(v))}`,
  );
  return [`*${producto.nombre}* 🍕`, ...lineas].join('\n');
}

/** Qué pizzas cuestan exactamente ese monto, por tamaño; null si ninguna. */
function textoPorMonto(monto: number, productos: ProductoDto[]): string | null {
  const pizzas = productos.filter((p) => /^pizza\b/i.test(p.nombre));
  const lineas = TAMANOS.flatMap((tamano) => {
    const nombres = pizzas
      .filter((p) =>
        p.variantes.some((v) => v.nombre === tamano && precioDe(v) === monto),
      )
      .map((p) => p.nombre.replace(/^pizza (de )?/i, ''));
    return nombres.length ? [`• ${tamano}: ${nombres.join(', ')}`] : [];
  });
  if (lineas.length === 0) return null;
  return [
    `Pizzas de ${pesos(monto)} 🍕`,
    ...lineas,
    'Dime cuál quieres y te la anoto.',
  ].join('\n');
}

/** Qué contestar a una pregunta de precio y de qué se trata. */
export type RespuestaPrecio =
  | { tipo: 'producto'; producto: ProductoDto; texto: string }
  | { tipo: 'monto' | 'general'; texto: string };

/**
 * La respuesta a una pregunta de precio: la del producto nombrado, la de un
 * monto ("las de 30 mil"), o la tabla general si pregunta por pizzas sin
 * decir cuál. null → no se entendió.
 */
export function respuestaPrecio(
  consulta: string,
  productos: ProductoDto[],
): RespuestaPrecio | null {
  const t = normalizarConsulta(consulta);
  const monto = montoDe(t);
  const porMonto = monto === null ? null : textoPorMonto(monto, productos);
  if (porMonto) return { tipo: 'monto', texto: porMonto };
  const { encontrado } = buscarProductoUnico(t, productos);
  if (encontrado) {
    const texto = textoPreciosProducto(encontrado, t);
    return { tipo: 'producto', producto: encontrado, texto };
  }
  const generica =
    /\b(pizzas?|pizas?|pisas?|pieza|personal|mediana|grande|porcion\w*|familiar)\b/.test(
      t,
    ) || t.replace(RELLENO, '').trim() === '';
  const texto = generica ? textoPreciosGenerales(productos, t) : null;
  return texto ? { tipo: 'general', texto } : null;
}

export function textoPrecio(
  consulta: string,
  productos: ProductoDto[],
): string | null {
  return respuestaPrecio(consulta, productos)?.texto ?? null;
}

/**
 * La primera frase de la descripción, sin paréntesis: la del catálogo trae la
 * vigencia y la nota de zonas lejanas, y el 8 dic 2026 el combo salía en
 * cinco renglones pegado a cada respuesta del domicilio.
 */
export function descripcionCorta(descripcion: string | null): string | null {
  if (!descripcion) return null;
  const [primera] = descripcion.split(/\.\s/);
  const limpia = primera.replace(/\s*\([^)]*\)/g, '').replace(/\.$/, '');
  return limpia.trim() ? `${limpia.trim()}.` : null;
}

function lineaPrecioCombo(combo: ProductoDto): string {
  const precio = pesos(Math.min(...combo.variantes.map(precioDe)));
  return `🔥 *${combo.nombre}*: ${precio}`;
}

/** El combo con lo que trae; null si hoy no se vende. */
export function textoCombo(productos: ProductoDto[]): string | null {
  const combo = comboDe(productos);
  if (!combo) return null;
  return [
    lineaPrecioCombo(combo),
    descripcionCorta(combo.descripcion),
    'El combo no admite cambios ni adicionales.',
  ]
    .filter(Boolean)
    .join('\n');
}

/**
 * "¿Puedo personalizar mi pizza en el combo?" (pregunta del anuncio): primero
 * la respuesta, después el combo. Antes recibía solo la tarjeta del combo.
 */
export function textoComboSinCambios(productos: ProductoDto[]): string | null {
  const combo = comboDe(productos);
  if (!combo) return null;
  return [
    'No 🙏 El combo no admite cambios ni adicionales, va tal cual:',
    lineaPrecioCombo(combo),
    descripcionCorta(combo.descripcion),
    'Si quieres una pizza a tu gusto, toca *Ver el menú*.',
  ]
    .filter(Boolean)
    .join('\n');
}

/** Las bebidas del combo y, al final, un botón más (ej. "Ver el menú"). */
export function botonesComboYMenu(
  productos: ProductoDto[],
  extra: BotonRespuesta,
): BotonRespuesta[] {
  return [...botonesCombo(productos).slice(0, MAX_BOTONES - 1), extra];
}

/** Un botón por bebida del combo: al tocarlo arranca el pedido. */
export function botonesCombo(productos: ProductoDto[]): BotonRespuesta[] {
  return (comboDe(productos)?.variantes ?? [])
    .slice(0, MAX_BOTONES)
    .map((v) => ({ id: `${PREFIJO_COMBO}${v.id}`, titulo: v.nombre }));
}
