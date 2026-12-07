import type { ProductoDto } from '../catalog/catalog.service';
import { COSTO_DOMICILIO_DEFAULT } from '../common/costos';
import { BOTON, PREFIJO_PEDIR } from './checkout-whatsapp';
import type { BotonRespuesta } from './mensajes-interactivos';
import { precioDe } from './precios-bot';
import { pesos } from './resumen-pedido';
import { tamanosMencionados } from './tamanos-pizza';

/**
 * La respuesta a "¿cuánto vale…?" que ya deja pedir: foto del producto, sus
 * precios y un botón por tamaño que arma el carrito de un toque. Antes iba
 * solo el texto con "Ver el menú", y quien preguntaba precio se iba sin pedir.
 */

export interface OfertaPedir {
  productoId: string;
  cuerpo: string;
  imagenUrl: string | null;
  botones: BotonRespuesta[];
}

const MAX_BOTONES = 3;
const BOTON_VER_MENU: BotonRespuesta = {
  id: BOTON.verMenu,
  titulo: 'Ver el menú',
};

/** La pizza de la casa (CLAUDE.md: producto ancla); null si hoy no está. */
export function productoAncla(productos: ProductoDto[]): ProductoDto | null {
  return (
    productos.find(
      (p) => /\bhorebs especial\b/i.test(p.nombre) && p.variantes.length,
    ) ?? null
  );
}

/** Los tamaños que nombró el cliente, o todos si no nombró ninguno. */
function variantesPedidas(
  producto: ProductoDto,
  consulta: string,
): ProductoDto['variantes'] {
  const nombrados: string[] = tamanosMencionados(consulta).map((m) => m.nombre);
  const elegidas = producto.variantes.filter((v) =>
    nombrados.includes(v.nombre),
  );
  return elegidas.length ? elegidas : producto.variantes;
}

function botonesDe(variantes: ProductoDto['variantes']): BotonRespuesta[] {
  if (variantes.length > MAX_BOTONES) return [BOTON_VER_MENU];
  if (variantes.length === 1) {
    return [
      { id: `${PREFIJO_PEDIR}${variantes[0].id}`, titulo: '🛒 Pedir ahora' },
      BOTON_VER_MENU,
    ];
  }
  return variantes.map((v) => ({
    id: `${PREFIJO_PEDIR}${v.id}`,
    titulo: `🛒 ${v.nombre}`,
  }));
}

function llamado(variantes: ProductoDto['variantes']): string {
  if (variantes.length > MAX_BOTONES) {
    return 'Dime cuál quieres y te lo anoto 👇';
  }
  return variantes.length === 1
    ? 'Toca *Pedir ahora* y te lo anoto 👇'
    : 'Toca el tamaño que quieres y te lo anoto 👇';
}

/**
 * Foto, precios (solo los tamaños preguntados) y botones de un producto.
 * `encabezado` va arriba del nombre (ej. "⭐ La firma de la casa").
 */
export function ofertaProducto(
  producto: ProductoDto,
  consulta: string,
  encabezado?: string,
  conDomicilio = false,
): OfertaPedir {
  const variantes = variantesPedidas(producto, consulta);
  // "¿La Horebs Especial mediana con domicilio?" (6 dic 2026): se da el total.
  const sumaDomicilio = conDomicilio && !/^combo\b/i.test(producto.nombre);
  const precios = variantes.map((v) =>
    sumaDomicilio
      ? `• ${v.nombre}: ${pesos(precioDe(v))} + domicilio ${pesos(COSTO_DOMICILIO_DEFAULT)} = *${pesos(precioDe(v) + COSTO_DOMICILIO_DEFAULT)}*`
      : `• ${v.nombre}: ${pesos(precioDe(v))}`,
  );
  const cuerpo = [
    encabezado,
    `*${producto.nombre}* 🍕`,
    ...precios,
    '',
    llamado(variantes),
  ]
    .filter((l) => l !== undefined)
    .join('\n');
  return {
    productoId: producto.id,
    cuerpo,
    imagenUrl: producto.imagen_url,
    botones: botonesDe(variantes),
  };
}
