import { Injectable } from '@nestjs/common';
import type { ItemCarritoResuelto } from '../catalog/catalog.service';
import { estadoAtencion, franjaVigente } from '../common/horario';
import { esPreguntaDeAdicionales } from './adicionales';
import { CheckoutEnviosService } from './checkout-envios.service';
import { CheckoutHistorialService } from './checkout-historial.service';
import { CheckoutPedidoService } from './checkout-pedido.service';
import { CheckoutPreguntasService } from './checkout-preguntas.service';
import {
  BOTON,
  BOTONES_LO_MISMO,
  BOTONES_MODALIDAD,
  completarDireccion,
  contextoSinMensaje,
  esBotonCheckout,
  esCancelar,
  esPregunta,
  faltaTelefono,
  listaItems,
  MENSAJE_CERRADO,
  PREFIJO_COMBO,
  metodoPagoDe,
  siguientePaso,
  telefonoDelContexto,
  textoLoMismo,
  tieneNombreReal,
  TEXTO_DIRECCION_INCOMPLETA,
  TEXTO_PEDIDO_CANCELADO,
  TEXTO_PEDIDO_VIEJO,
  TEXTO_PEDIR_NOMBRE,
  validarTelefonoCO,
  type ContextoCheckout,
  type EntradaCheckout,
  type MetodoPagoBot,
} from './checkout-whatsapp';
import {
  fueraDeTurno,
  pasoHora,
  pasoModalidad,
  pasoNombre,
  type ResultadoPaso,
} from './checkout-pasos';
import type {
  CheckoutWhatsapp,
  ItemCarritoPendiente,
} from './conversaciones.service';
import type { CanalMensajeria } from './conversaciones.tipos';

const URL_CATALOGO = 'https://pizzeriahorebs.shop/catalogo';
export const TEXTO_PIDE_ESCRITA =
  'Para que el domiciliario llegue exacto, escríbeme la dirección con barrio y una referencia. La ubicación del teléfono suele quedar a unas cuadras 📍';

/**
 * Checkout del bot por botones: modalidad → dirección → nombre → hora de
 * entrega → pago → pedido creado. Solo de 11:00 a.m. a 11:00 p.m.; antes de
 * las 4:00 p.m. el pedido queda como reserva. Determinístico de punta a punta — ningún paso pasa por
 * Gemini, así que nada de lo que ve el cliente acá lo escribe el modelo.
 * Si el cliente escribe algo que no corresponde al paso (una pregunta),
 * `manejar` devuelve false y responde Gemini; el checkout queda donde
 * estaba y los botones siguen sirviendo.
 */
@Injectable()
export class CheckoutWhatsappService {
  constructor(
    private readonly historial: CheckoutHistorialService,
    private readonly envios: CheckoutEnviosService,
    private readonly pedido: CheckoutPedidoService,
    private readonly preguntas: CheckoutPreguntasService,
  ) {}

  /** Arranca el checkout con un carrito ya validado (catálogo o "lo mismo"). */
  async iniciar(
    ctx: ContextoCheckout,
    disponibles: ItemCarritoResuelto[],
    noDisponibles: number,
    nota: string | null,
  ): Promise<void> {
    if (estadoAtencion(new Date()) === 'cerrado') {
      await this.envios.limpiar(ctx);
      await this.envios.texto(ctx, MENSAJE_CERRADO);
      return;
    }
    if (disponibles.length === 0) {
      await this.envios.limpiar(ctx);
      await this.envios.texto(
        ctx,
        'Ninguno de esos productos está disponible en este momento 😕 ¿Querés que te mande el menú?',
      );
      return;
    }
    await this.envios.guardarCarrito(
      ctx,
      disponibles.map((i) => ({
        varianteId: i.varianteId,
        cantidad: i.cantidad,
      })),
    );
    this.envios.avisarMeta(ctx, 'InitiateCheckout');
    const checkout: CheckoutWhatsapp = {
      paso: 'modalidad',
      ...(nota ? { nota } : {}),
    };
    await this.envios.guardar(ctx, checkout);
    const aviso =
      noDisponibles > 0
        ? `\n(${noDisponibles} producto(s) ya no están disponibles y los saqué.)`
        : '';
    const anotado = `¡Anotado! 🍕\n${listaItems(disponibles)}${aviso}`;
    if (await this.preguntas.ofrecerAdicionales(ctx, checkout, anotado)) return;
    await this.envios.botones(
      ctx,
      `${anotado}\n\n¿Cómo lo quieres?`,
      BOTONES_MODALIDAD,
    );
  }

  /** true si el checkout se hizo cargo del mensaje; false → responde Gemini. */
  async manejar(
    ctx: ContextoCheckout,
    entrada: EntradaCheckout,
  ): Promise<boolean> {
    if (await this.respuestaSinPaso(ctx, entrada)) return true;

    const checkout = await this.envios.obtener(ctx);
    if (!checkout) {
      // Un botón viejo (de un pedido ya creado o cancelado).
      if (entrada.tipo === 'boton' && esBotonCheckout(entrada.id)) {
        await this.envios.texto(ctx, TEXTO_PEDIDO_VIEJO);
        return true;
      }
      return false;
    }

    if (checkout.pausado) return this.reanudar(ctx, checkout, entrada);

    const adelantado = fueraDeTurno(checkout, entrada);
    if (await this.aplicar(ctx, checkout, adelantado)) return true;

    if (
      entrada.tipo === 'texto' &&
      (await this.textoLibre(ctx, checkout, entrada.texto))
    ) {
      return true;
    }
    return this.manejarPaso(ctx, checkout, entrada);
  }

  /**
   * Tras intervenir una persona, solo un botón del checkout lo retoma; si el
   * cliente ya pidió (el equipo se lo tomó a mano), se descarta.
   */
  private async reanudar(
    ctx: ContextoCheckout,
    checkout: CheckoutWhatsapp,
    entrada: EntradaCheckout,
  ): Promise<boolean> {
    if (entrada.tipo !== 'boton' || !esBotonCheckout(entrada.id)) return false;
    const telefono = telefonoDelContexto(ctx);
    if (telefono && (await this.historial.pidioHacePoco(telefono))) {
      await this.envios.limpiar(ctx);
      await this.envios.texto(ctx, TEXTO_PEDIDO_VIEJO);
      return true;
    }
    delete checkout.pausado;
    return this.manejarPaso(ctx, checkout, entrada);
  }

  /** Lo que vale en cualquier paso si el cliente lo escribe: cancelar o un adicional. */
  private async textoLibre(
    ctx: ContextoCheckout,
    checkout: CheckoutWhatsapp,
    texto: string,
  ): Promise<boolean> {
    if (esCancelar(texto)) {
      await this.envios.limpiar(ctx);
      await this.envios.texto(ctx, TEXTO_PEDIDO_CANCELADO);
      return true;
    }
    return (
      checkout.paso !== 'adicionales' &&
      (await this.preguntas.adicionalEscrito(ctx, checkout, texto))
    );
  }

  /** Lo que se contesta aunque no haya checkout: botones del saludo y precios de adicionales. */
  private async respuestaSinPaso(
    ctx: ContextoCheckout,
    entrada: EntradaCheckout,
  ): Promise<boolean> {
    if (entrada.tipo === 'boton') return this.botonSinPaso(ctx, entrada.id);
    return (
      entrada.tipo === 'texto' &&
      esPreguntaDeAdicionales(entrada.texto) &&
      (await this.preguntas.infoAdicionales(ctx))
    );
  }

  /**
   * Los botones del saludo ("lo mismo", "ver el menú", "otra cosa") valen
   * sin un checkout en curso. true si el botón era uno de esos.
   */
  private async botonSinPaso(
    ctx: ContextoCheckout,
    id: string,
  ): Promise<boolean> {
    if (id.startsWith(PREFIJO_COMBO)) {
      await this.pedirCombo(ctx, id.slice(PREFIJO_COMBO.length));
    } else if (id === BOTON.loMismo) {
      await this.repetirUltimoPedido(ctx);
    } else if (id === BOTON.verMenu) {
      await this.envios.catalogo(ctx, URL_CATALOGO);
    } else if (id === BOTON.otraCosa) {
      await this.envios.texto(ctx, '¡Dale! Cuéntame qué se te antoja hoy 🍕');
    } else {
      return false;
    }
    return true;
  }

  private async pedirCombo(
    ctx: ContextoCheckout,
    varianteId: string,
  ): Promise<void> {
    const { disponibles, noDisponibles } =
      await this.historial.carritoDeVariante(varianteId);
    await this.iniciar(ctx, disponibles, noDisponibles, null);
  }

  private async manejarPaso(
    ctx: ContextoCheckout,
    checkout: CheckoutWhatsapp,
    entrada: EntradaCheckout,
  ): Promise<boolean> {
    switch (checkout.paso) {
      case 'adicionales':
        return this.manejarAdicionales(ctx, checkout, entrada);
      case 'modalidad':
        return this.aplicar(ctx, checkout, pasoModalidad(checkout, entrada));
      case 'direccion':
        return this.manejarDireccion(ctx, checkout, entrada);
      case 'nombre':
        return this.aplicar(ctx, checkout, pasoNombre(checkout, entrada));
      case 'telefono':
        return this.manejarTelefono(ctx, checkout, entrada);
      case 'hora':
        return this.aplicar(ctx, checkout, pasoHora(checkout, entrada));
      case 'pago':
        return this.manejarPago(ctx, checkout, entrada);
    }
  }

  private async aplicar(
    ctx: ContextoCheckout,
    checkout: CheckoutWhatsapp,
    resultado: ResultadoPaso,
  ): Promise<boolean> {
    if (resultado.tipo === 'ignorar') return false;
    if (resultado.tipo === 'avanzar') {
      if (resultado.aviso) await this.envios.texto(ctx, resultado.aviso);
      await this.avanzar(ctx, checkout);
      return true;
    }
    if (resultado.guardar) await this.envios.guardar(ctx, checkout);
    await this.envios.texto(ctx, resultado.texto);
    return true;
  }

  private async manejarPago(
    ctx: ContextoCheckout,
    checkout: CheckoutWhatsapp,
    entrada: EntradaCheckout,
  ): Promise<boolean> {
    const metodo = metodoPagoDe(entrada);
    if (!metodo) return false;
    await this.crearPedido(ctx, checkout, metodo);
    return true;
  }

  private async manejarAdicionales(
    ctx: ContextoCheckout,
    checkout: CheckoutWhatsapp,
    entrada: EntradaCheckout,
  ): Promise<boolean> {
    const respuesta = await this.preguntas.responderAdicionales(
      ctx,
      checkout,
      entrada,
    );
    if (respuesta === 'ignorar') return false;
    if (respuesta === 'listo') await this.avanzar(ctx, checkout);
    return true;
  }

  private async manejarDireccion(
    ctx: ContextoCheckout,
    checkout: CheckoutWhatsapp,
    entrada: EntradaCheckout,
  ): Promise<boolean> {
    if (entrada.tipo === 'boton' && entrada.id === BOTON.otraDireccion) {
      await this.preguntas.pedirDireccion(ctx, checkout);
      return true;
    }
    if (entrada.tipo === 'ubicacion') {
      // El pin no sirve para entregar (queda a cuadras de la casa).
      await this.envios.texto(ctx, TEXTO_PIDE_ESCRITA);
      return true;
    }
    if (completarDireccion(checkout, entrada)) {
      await this.avanzar(ctx, checkout);
      return true;
    }
    if (entrada.tipo !== 'texto' || esPregunta(entrada.texto)) return false;
    await this.envios.texto(ctx, TEXTO_DIRECCION_INCOMPLETA);
    return true;
  }

  private async manejarTelefono(
    ctx: ContextoCheckout,
    checkout: CheckoutWhatsapp,
    entrada: EntradaCheckout,
  ): Promise<boolean> {
    if (entrada.tipo !== 'texto') return false;
    const telefono = validarTelefonoCO(entrada.texto);
    if (!telefono) {
      await this.envios.texto(
        ctx,
        'Porfa escribe un número de teléfono de 10 dígitos (ej. 315 786 1208) para poder contactarte por el pedido 📱',
      );
      return true;
    }
    checkout.telefono = telefono;
    await this.envios.guardarTelefono(ctx, telefono).catch(() => undefined);
    await this.avanzar(ctx, checkout);
    return true;
  }

  private async completarConClienteConocido(
    ctx: ContextoCheckout,
    checkout: CheckoutWhatsapp,
  ): Promise<void> {
    const tel = telefonoDelContexto(ctx);
    if (tieneNombreReal(checkout) || !tel) return;
    const cliente = await this.historial.cliente(tel);
    // Un cliente guardado con un relleno del modelo no cuenta como conocido.
    if (!cliente || !tieneNombreReal(cliente)) return;
    checkout.nombre = cliente.nombre ?? undefined;
    checkout.apellido = cliente.apellido ?? undefined;
  }

  /**
   * Pedido calculado por calcular_pedido (escrito por texto): queda listo
   * para cobrar con los mismos botones de pago. Devuelve el resumen enviado.
   */
  async ofrecerPagoDesdeCalculo(datos: {
    identificadorExterno: string;
    conversacionId: string;
    items: ItemCarritoPendiente[];
    checkout: CheckoutWhatsapp;
    canal?: CanalMensajeria;
    telefono?: string | null;
  }): Promise<string> {
    const ctx = contextoSinMensaje(datos);
    await this.envios.guardarCarrito(ctx, datos.items);
    // En Messenger e Instagram el número no viene con la cuenta: se pide
    // antes de la hora y el pago, y el checkout sigue solo cuando lo escribe.
    if (faltaTelefono(datos.checkout, datos.canal, datos.telefono)) {
      await this.preguntas.pedirTelefono(ctx, datos.checkout);
      return 'Se le pidió al cliente su número de teléfono; el resumen y los botones de pago le llegan cuando lo escriba.';
    }
    // Falta la hora de entrega: primero la lista de franjas, el resumen
    // sale cuando la elige.
    if (!datos.checkout.entrega) {
      await this.preguntas.hora(ctx, datos.checkout);
      return 'Se le mandó al cliente la lista de horarios de entrega; el resumen y los botones de pago le llegan cuando elija la hora.';
    }
    return this.preguntas.pago(ctx, datos.checkout);
  }

  /**
   * "¿Lo mismo de la última vez?" con botones. false si el cliente nunca
   * compró o ninguno de esos productos sigue disponible.
   */
  async ofrecerLoMismo(ctx: ContextoCheckout): Promise<boolean> {
    // Fuera de horario responde Gemini (sabe el horario por obtener_horario).
    if (estadoAtencion(new Date()) === 'cerrado') return false;
    // Con un pedido en camino o un reclamo atendido, ofrecer otro molesta.
    if (await this.historial.enAtencion(ctx)) return false;
    const { disponibles } = await this.historial.ultimoPedidoRepetible(
      ctx.identificadorExterno,
    );
    if (disponibles.length === 0) return false;
    const cliente = await this.historial.cliente(ctx.identificadorExterno);
    await this.envios.botones(
      ctx,
      textoLoMismo(cliente?.nombre, disponibles),
      BOTONES_LO_MISMO,
    );
    return true;
  }

  private async repetirUltimoPedido(ctx: ContextoCheckout): Promise<void> {
    const { disponibles, noDisponibles } =
      await this.historial.ultimoPedidoRepetible(ctx.identificadorExterno);
    await this.iniciar(ctx, disponibles, noDisponibles, null);
  }

  /** Vuelve a hacer la pregunta del paso en curso. false si no hay checkout. */
  async repreguntar(ctx: ContextoCheckout): Promise<boolean> {
    const checkout = await this.envios.obtener(ctx);
    if (!checkout || checkout.pausado) return false;
    await this.avanzar(ctx, checkout);
    return true;
  }

  /** Completa lo que ya se sabe del cliente y pregunta lo que falta. */
  private async avanzar(
    ctx: ContextoCheckout,
    checkout: CheckoutWhatsapp,
  ): Promise<void> {
    await this.completarConClienteConocido(ctx, checkout);
    checkout.paso = siguientePaso(checkout, ctx.canal, ctx.telefono);
    switch (checkout.paso) {
      case 'modalidad':
        await this.envios.guardar(ctx, checkout);
        await this.envios.botones(ctx, '¿Cómo lo quieres?', BOTONES_MODALIDAD);
        return;
      case 'direccion':
        await this.preguntas.direccion(ctx, checkout);
        return;
      case 'nombre':
        await this.envios.guardar(ctx, checkout);
        await this.envios.texto(ctx, TEXTO_PEDIR_NOMBRE);
        return;
      case 'telefono':
        await this.preguntas.pedirTelefono(ctx, checkout);
        return;
      case 'hora':
        await this.preguntas.hora(ctx, checkout);
        return;
      case 'pago':
        await this.preguntas.pago(ctx, checkout);
        return;
    }
  }

  private async crearPedido(
    ctx: ContextoCheckout,
    checkout: CheckoutWhatsapp,
    metodo: MetodoPagoBot,
  ): Promise<void> {
    // Última barrera: el 27 nov 2026 un pedido salió a cocina con nombre y
    // dirección "No especificado". Si falta un dato real, se pregunta.
    if (siguientePaso(checkout, ctx.canal, ctx.telefono) !== 'pago') {
      await this.avanzar(ctx, checkout);
      return;
    }
    // La franja puede vencer mientras el cliente decide cómo pagar (o el
    // local puede haber cerrado): se vuelve a ofrecer la lista.
    const franja = franjaVigente(checkout.entrega ?? 'ya', new Date());
    if (!franja) {
      await this.envios.texto(
        ctx,
        'Esa hora ya no está disponible 🙏 Elige otra, porfa.',
      );
      await this.preguntas.hora(ctx, checkout);
      return;
    }
    await this.pedido.crear(ctx, checkout, metodo, franja);
  }
}
