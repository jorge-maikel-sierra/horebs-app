import { respuestaEsNo, respuestaEsSi, sumarAlCarrito } from './adicionales';
import type { DepsAjustes } from './checkout-ajustes';
import {
  BOTON,
  type ContextoCheckout,
  type EntradaCheckout,
} from './checkout-whatsapp';
import type { CheckoutWhatsapp } from './conversaciones.tipos';
import {
  bebidaSugerida,
  BOTONES_BEBIDA,
  textoBebidaAgregada,
  textoOfertaBebida,
  TEXTO_SIN_BEBIDA,
  type BebidaSugerida,
} from './venta-adicional';

/**
 * Lo que se ofrece después de anotar el carrito: primero la bebida (venta
 * adicional, una vez por pedido) y después los adicionales de la pizza. La
 * pregunta de la bebida vive dentro del paso `adicionales` con la marca
 * `bebidaPendiente`, así que los cortes de ese paso (no se adelanta la
 * modalidad, el recordatorio retoma con "¿Cómo lo quieres?") valen igual.
 */

type Respuesta = 'esperando' | 'listo' | 'ignorar';

async function sugerida(
  deps: DepsAjustes,
  ctx: ContextoCheckout,
): Promise<BebidaSugerida | null> {
  const { disponibles, productos } = await deps.historial.carritoEditable(
    ctx.canal ?? 'whatsapp',
    ctx.identificadorExterno,
  );
  return bebidaSugerida(disponibles, productos);
}

/** true si mandó una pregunta (bebida o adicionales) y espera la respuesta. */
export async function ofrecerExtras(
  deps: DepsAjustes,
  ctx: ContextoCheckout,
  checkout: CheckoutWhatsapp,
  cuerpo: string,
): Promise<boolean> {
  const bebida = checkout.bebidaOfrecida ? null : await sugerida(deps, ctx);
  if (!bebida) {
    delete checkout.bebidaPendiente;
    return deps.preguntas.ofrecerAdicionales(ctx, checkout, cuerpo);
  }
  checkout.paso = 'adicionales';
  checkout.bebidaOfrecida = true;
  checkout.bebidaPendiente = true;
  await deps.envios.guardar(ctx, checkout);
  await deps.envios.botones(
    ctx,
    `${cuerpo}\n\n${textoOfertaBebida(bebida)}`,
    BOTONES_BEBIDA,
  );
  return true;
}

function decisionBebida(entrada: EntradaCheckout): 'si' | 'no' | null {
  if (entrada.tipo === 'boton') {
    if (entrada.id === BOTON.bebidaSi) return 'si';
    return entrada.id === BOTON.bebidaNo ? 'no' : null;
  }
  if (entrada.tipo !== 'texto') return null;
  if (respuestaEsSi(entrada.texto)) return 'si';
  return respuestaEsNo(entrada.texto) ? 'no' : null;
}

/** Agrega la bebida si dijo que sí; devuelve el aviso para el cliente. */
async function aplicarBebida(
  deps: DepsAjustes,
  ctx: ContextoCheckout,
  decision: 'si' | 'no',
): Promise<string> {
  if (decision === 'no') return TEXTO_SIN_BEBIDA;
  const canal = ctx.canal ?? 'whatsapp';
  const { carrito, disponibles, productos } =
    await deps.historial.carritoEditable(canal, ctx.identificadorExterno);
  const bebida = bebidaSugerida(disponibles, productos);
  if (!bebida) return TEXTO_SIN_BEBIDA;
  await deps.envios.guardarCarrito(
    ctx,
    sumarAlCarrito(carrito, bebida.varianteId),
  );
  return textoBebidaAgregada(bebida);
}

/**
 * Responde al paso `adicionales`: con la bebida pendiente, el sí o el no de
 * la bebida y luego la pregunta de adicionales; si no, los adicionales de
 * siempre. Cualquier otra respuesta cierra la pregunta de la bebida.
 */
export async function responderExtras(
  deps: DepsAjustes,
  ctx: ContextoCheckout,
  checkout: CheckoutWhatsapp,
  entrada: EntradaCheckout,
): Promise<Respuesta> {
  const decision = checkout.bebidaPendiente ? decisionBebida(entrada) : null;
  delete checkout.bebidaPendiente;
  if (!decision) {
    return deps.preguntas.responderAdicionales(ctx, checkout, entrada);
  }
  const aviso = await aplicarBebida(deps, ctx, decision);
  if (await deps.preguntas.ofrecerAdicionales(ctx, checkout, aviso)) {
    return 'esperando';
  }
  await deps.envios.texto(ctx, aviso);
  return 'listo';
}
