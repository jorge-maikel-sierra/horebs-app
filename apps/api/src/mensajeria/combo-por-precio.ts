import type { ProductoDto } from '../catalog/catalog.service';
import { normalizarConsulta } from './intenciones-whatsapp';
import type { CatalogService } from '../catalog/catalog.service';
import type { CheckoutEnviosService } from './checkout-envios.service';
import type { ContextoCheckout } from './checkout-whatsapp';
import { botonesCombo, comboDe, precioDe, textoCombo } from './precios-bot';

// "La pizza personal de $21.900" y "en la publicación dice 21900" (18 y 19 dic
// 2026): el precio del anuncio es el del combo, y el bot ofreció la Especial.
const NUMERO_CON_MILES = /\b(\d{1,3})[. ]?(\d{3})\b/g;
// Con esto en el mensaje el número es un pago o un total, no una pregunta.
const HABLA_DE_PAGO =
  /\b(pago|pagar|pagare|pague|transferi\w*|comprobante|vuelto|cambio|billete|total|pedido)\b/;
// "Combo mediano": no existe, solo hay un combo.
const COMBO_OTRO_TAMANO = /\bcombos? (mediano|grande|familiar|xl|doble)\b/;

/** Los montos de cuatro o cinco cifras que nombra el texto. */
function montosDe(t: string): number[] {
  return [...t.matchAll(NUMERO_CON_MILES)].map((m) => Number(m[1] + m[2]));
}

/** El combo que el cliente quiere, por su precio o por su nombre; null si no habla de él. */
export function comboPedidoPorPrecio(
  texto: string,
  productos: ProductoDto[],
): { otroTamano: boolean } | null {
  const combo = comboDe(productos);
  if (!combo) return null;
  const t = normalizarConsulta(texto);
  if (COMBO_OTRO_TAMANO.test(t)) return { otroTamano: true };
  if (HABLA_DE_PAGO.test(t)) return null;
  const precios = combo.variantes.map(precioDe);
  return montosDe(t).some((m) => precios.includes(m))
    ? { otroTamano: false }
    : null;
}

export const TEXTO_SOLO_COMBO_PERSONAL =
  'Por ahora solo tenemos el *Combo Personal* 🙏 Así es:';

/**
 * "La pizza personal de $21.900" o "combo mediano": el único combo que hay,
 * con su tarjeta y botones. false si el texto no habla del combo.
 */
export async function responderComboPorPrecio(
  envios: CheckoutEnviosService,
  catalog: CatalogService,
  ctx: ContextoCheckout,
  texto: string,
): Promise<boolean> {
  const productos = await catalog.getProductos();
  const pedido = comboPedidoPorPrecio(texto, productos);
  const tarjeta = pedido ? textoCombo(productos) : null;
  if (!pedido || !tarjeta) return false;
  await envios.textoConOpciones(
    ctx,
    pedido.otroTamano ? `${TEXTO_SOLO_COMBO_PERSONAL}\n${tarjeta}` : tarjeta,
    botonesCombo(productos),
  );
  return true;
}
