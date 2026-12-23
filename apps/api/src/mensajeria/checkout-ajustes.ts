import type { CheckoutEnviosService } from './checkout-envios.service';
import type { CheckoutHistorialService } from './checkout-historial.service';
import {
  textoPedirTelefono,
  type CheckoutPreguntasService,
} from './checkout-preguntas.service';
import {
  BOTON,
  BOTON_MITAD_OTRO,
  mitadDeBoton,
  varianteDeBoton,
  BOTONES_MODALIDAD,
  listaItems,
  textoLoMismo,
  quierePagarEnEfectivo,
  telefonoDelContexto,
  tieneNombreReal,
  quierePagarPorTransferencia,
  type ContextoCheckout,
  type EntradaCheckout,
} from './checkout-whatsapp';
import type { CheckoutWhatsapp } from './conversaciones.service';
import type {
  ItemCarritoResuelto,
  ProductoDto,
} from '../catalog/catalog.service';
import type { ItemCarritoPendiente } from './conversaciones.tipos';
import { estadoAtencion } from '../common/horario';
import { ahorroConCombo, botonesLoMismo } from './combo-ahorro';
import {
  aplicarEdicionCarrito,
  leerEdicionCarrito,
  type ResultadoEdicion,
} from './edicion-carrito';
import { aplicarEdicionItems, leerEdicionItems } from './edicion-items';
import { quitaUnAdicional, quitarAdicionales } from './quitar-adicionales';
import {
  BOTONES_ADICIONALES,
  TEXTO_RETOMA_ADICIONALES,
  TEXTO_PASO_A_EFECTIVO,
  textoPasoATransferencia,
} from './textos-whatsapp';

/** Ajustes a mitad del checkout que no cambian el paso: carrito, total y pago. */
export interface DepsAjustes {
  envios: CheckoutEnviosService;
  historial: CheckoutHistorialService;
  preguntas: CheckoutPreguntasService;
}

/**
 * Sin checkout, "Transferencia" (botón viejo o escrito) con un pedido ya
 * creado: se pasa a transferencia y se manda la llave, sin una persona.
 */
export async function cambiarATransferencia(
  deps: DepsAjustes,
  ctx: ContextoCheckout,
  entrada: EntradaCheckout,
): Promise<boolean> {
  const pide =
    entrada.tipo === 'boton'
      ? entrada.id === BOTON.transferencia
      : entrada.tipo === 'texto' && quierePagarPorTransferencia(entrada.texto);
  if (
    !pide ||
    !(await deps.historial.pasarPedidoATransferencia(ctx.conversacionId))
  ) {
    return false;
  }
  await deps.envios.texto(ctx, textoPasoATransferencia());
  return true;
}

/**
 * Sin checkout, "Efectivo" (botón o escrito) con un pedido ya creado por
 * transferencia y sin comprobante: pasa a efectivo sin una persona.
 */
export async function cambiarAEfectivo(
  deps: DepsAjustes,
  ctx: ContextoCheckout,
  entrada: EntradaCheckout,
): Promise<boolean> {
  const pide =
    entrada.tipo === 'boton'
      ? entrada.id === BOTON.efectivo
      : entrada.tipo === 'texto' && quierePagarEnEfectivo(entrada.texto);
  if (
    !pide ||
    !(await deps.historial.pasarPedidoAEfectivo(ctx.conversacionId))
  ) {
    return false;
  }
  await deps.envios.texto(ctx, TEXTO_PASO_A_EFECTIVO);
  return true;
}

/** Un pedido ya creado cambia de método de pago entre transferencia y efectivo. */
export async function cambiarMetodoDePago(
  deps: DepsAjustes,
  ctx: ContextoCheckout,
  entrada: EntradaCheckout,
): Promise<boolean> {
  return (
    (await cambiarATransferencia(deps, ctx, entrada)) ||
    (await cambiarAEfectivo(deps, ctx, entrada))
  );
}

/** Tras contestar el total, vuelve a hacer la pregunta del paso (la dirección y el nombre ya la traen). */
export async function repetirPregunta(
  deps: DepsAjustes,
  ctx: ContextoCheckout,
  checkout: CheckoutWhatsapp,
): Promise<void> {
  switch (checkout.paso) {
    case 'adicionales':
      await deps.envios.botones(
        ctx,
        TEXTO_RETOMA_ADICIONALES,
        BOTONES_ADICIONALES,
      );
      return;
    case 'modalidad':
      await deps.envios.botones(ctx, '¿Cómo lo quieres?', BOTONES_MODALIDAD);
      return;
    case 'hora':
      await deps.preguntas.hora(ctx, checkout);
      return;
    case 'telefono':
      await deps.envios.texto(ctx, textoPedirTelefono(checkout));
      return;
    default:
      return;
  }
}

/** La edición de pizzas primero; si no aplica, la de otros productos y cantidades. */
function resolverEdicion(
  pedida: {
    edicion: ReturnType<typeof leerEdicionCarrito>;
    items: ReturnType<typeof leerEdicionItems>;
  },
  datos: {
    carrito: ItemCarritoPendiente[];
    disponibles: ItemCarritoResuelto[];
    productos: ProductoDto[];
  },
): ResultadoEdicion {
  const { carrito, disponibles, productos } = datos;
  const deLaPizza: ResultadoEdicion = pedida.edicion
    ? aplicarEdicionCarrito(pedida.edicion, carrito, disponibles, productos)
    : { ok: false, texto: '' };
  if (deLaPizza.ok || deLaPizza.texto || !pedida.items) return deLaPizza;
  return aplicarEdicionItems(pedida.items, carrito, disponibles);
}

/**
 * "Las dos pizzas son grandes", "quita la pizza 2": cambia el carrito y lo
 * dice. false si el mensaje no pide editarlo; quien llama retoma el paso.
 */
export async function editarCarrito(
  deps: Pick<DepsAjustes, 'envios' | 'historial'>,
  ctx: ContextoCheckout,
  texto: string,
): Promise<boolean> {
  const edicion = leerEdicionCarrito(texto);
  const items = leerEdicionItems(texto);
  if (!edicion && !items) return false;
  const { carrito, disponibles, productos } =
    await deps.historial.carritoEditable(
      ctx.canal ?? 'whatsapp',
      ctx.identificadorExterno,
    );
  const resultado = resolverEdicion(
    { edicion, items },
    { carrito, disponibles, productos },
  );
  if (!resultado.ok) {
    if (resultado.texto) await deps.envios.texto(ctx, resultado.texto);
    return resultado.texto !== '';
  }
  await deps.envios.guardarCarrito(ctx, resultado.carrito);
  const nuevos = await deps.historial.carritoEditable(
    ctx.canal ?? 'whatsapp',
    ctx.identificadorExterno,
  );
  await deps.envios.texto(
    ctx,
    `${resultado.aviso}\n${listaItems(nuevos.disponibles)}`,
  );
  return true;
}

/** "Quita el borde" / "cancelar la adición": solo los adicionales, no el pedido. */
export async function quitarAdicionalesEscrito(
  deps: Pick<DepsAjustes, 'envios' | 'historial'>,
  ctx: ContextoCheckout,
  texto: string,
): Promise<boolean> {
  if (!quitaUnAdicional(texto)) return false;
  const { carrito, disponibles } = await deps.historial.carritoEditable(
    ctx.canal ?? 'whatsapp',
    ctx.identificadorExterno,
  );
  const resultado = quitarAdicionales(texto, carrito, disponibles);
  if (!resultado.ok) return false;
  await deps.envios.guardarCarrito(ctx, resultado.carrito);
  await deps.envios.texto(ctx, resultado.aviso);
  return true;
}

export async function ofrecerLoMismo(
  deps: Pick<DepsAjustes, 'envios' | 'historial'>,
  ctx: ContextoCheckout,
): Promise<boolean> {
  const { envios, historial } = deps;
  // Fuera de horario responde Gemini (sabe el horario por obtener_horario).
  if (estadoAtencion(new Date()) === 'cerrado') return false;
  // Con un pedido en camino o un reclamo atendido, ofrecer otro molesta.
  if (await historial.enAtencion(ctx)) return false;
  const { disponibles } = await historial.ultimoPedidoRepetible(
    ctx.identificadorExterno,
  );
  if (disponibles.length === 0) return false;
  const cliente = await historial.cliente(ctx.identificadorExterno);
  const ahorro = ahorroConCombo(disponibles, await historial.productos());
  const texto = textoLoMismo(cliente?.nombre, disponibles);
  await envios.botones(
    ctx,
    ahorro ? `${texto}\n\n${ahorro.texto}` : texto,
    botonesLoMismo(ahorro),
  );
  return true;
}

export const TEXTO_OTRA_MITAD =
  'Dime qué dos sabores y de qué tamaño la quieres y te la cotizo 🍕';

type Iniciar = (
  disponibles: ItemCarritoResuelto[],
  noDisponibles: number,
  nota: string | null,
) => Promise<void>;

/**
 * Los botones del saludo ("lo mismo", "ver el menú", "otra cosa", "sí,
 * anotarla" de una mitad y mitad) valen sin un checkout en curso. true si el
 * botón era uno de esos.
 */
export async function botonSinPaso(
  deps: DepsAjustes,
  iniciar: Iniciar,
  ctx: ContextoCheckout,
  id: string,
): Promise<boolean> {
  const { envios, historial } = deps;
  const varianteId = varianteDeBoton(id);
  const mitad = mitadDeBoton(id);
  if (mitad) {
    const c = await historial.carritoMitad(
      mitad.varianteId,
      mitad.varianteMitadId,
    );
    await iniciar(c.disponibles, c.noDisponibles, c.nota);
  } else if (id === BOTON_MITAD_OTRO) {
    await envios.texto(ctx, TEXTO_OTRA_MITAD);
  } else if (varianteId) {
    const c = await historial.carritoDeVariante(varianteId);
    await iniciar(c.disponibles, c.noDisponibles, null);
  } else if (id === BOTON.loMismo) {
    const c = await historial.ultimoPedidoRepetible(ctx.identificadorExterno);
    await iniciar(c.disponibles, c.noDisponibles, null);
  } else if (id === BOTON.verMenu) {
    await envios.catalogo(ctx);
  } else if (id === BOTON.otraCosa) {
    await envios.texto(ctx, '¡Dale! Cuéntame qué se te antoja hoy 🍕');
  } else {
    return false;
  }
  return true;
}

export async function completarConClienteConocido(
  deps: Pick<DepsAjustes, 'historial'>,
  ctx: ContextoCheckout,
  checkout: CheckoutWhatsapp,
): Promise<void> {
  const tel = telefonoDelContexto(ctx);
  if (tieneNombreReal(checkout) || !tel) return;
  const cliente = await deps.historial.cliente(tel);
  // Un cliente guardado con un relleno del modelo no cuenta como conocido.
  if (!cliente || !tieneNombreReal(cliente)) return;
  checkout.nombre = cliente.nombre ?? undefined;
  checkout.apellido = cliente.apellido ?? undefined;
}
