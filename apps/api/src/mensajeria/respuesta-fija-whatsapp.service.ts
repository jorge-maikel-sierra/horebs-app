import { Injectable } from '@nestjs/common';
import type { BotonRespuesta } from './mensajes-interactivos';
import { CatalogService, type ProductoDto } from '../catalog/catalog.service';
import { buscarProductoUnico } from './busqueda-productos';
import { productoEnContexto } from './texto-producto';
import { CheckoutEnviosService } from './checkout-envios.service';
import {
  BOTON,
  PREFIJO_COMBO,
  type ContextoCheckout,
} from './checkout-whatsapp';
import { CheckoutWhatsappService } from './checkout-whatsapp.service';
import { mostroElCombo, respuestaTrasElCombo } from './combo-contexto';
import {
  intencionWhatsapp,
  type IntencionWhatsapp,
} from './intenciones-whatsapp';
import { PedidoAbiertoService } from './pedido-abierto.service';
import { responderComboPorPrecio } from './combo-por-precio';
import { leerPedidoCorto, resolverPedidoCorto } from './pedido-corto';
import {
  TEXTO_RESERVA,
  textoNegocio,
  preguntaDeAnuncio,
  textoPersonalizar,
} from './preguntas-anuncio';
import { estadoAtencion } from '../common/horario';
import {
  ofertaProducto,
  productoAncla,
  type OfertaPedir,
} from './oferta-pedir';
import {
  botonesCombo,
  botonesComboYMenu,
  esPreguntaSuelta,
  respuestaPrecio,
  textoCombo,
  textoComboSinCambios,
} from './precios-bot';
import {
  detectarIntenciones,
  textoDeIntencion,
  textoDomicilio,
  textoGracias,
  textoSaludo,
  type IntencionFija,
} from './respuestas-fijas';
import {
  BOTON_NOVENA,
  BOTON_VER_COMBO,
  BOTONES_SALUDO,
  esTemporadaNovena,
  TEXTO_NOVENA,
  TEXTO_COMBO_PAUSADO,
  TEXTO_SALUDO_CORTO,
  TEXTO_COMBO_SIN_CAMBIOS,
  TEXTO_SIN_DESCUENTO_VOLUMEN,
  textoTiempoEntrega,
  TEXTO_SIN_FACTURA,
} from './textos-whatsapp';

const LARGO_INICIO_SALUDO = 20;
const BOTON_VER_MENU: BotonRespuesta = {
  id: BOTON.verMenu,
  titulo: 'Ver el menú',
};

export type FijaWhatsapp = IntencionWhatsapp | IntencionFija;

function pasaAlEquipo(f: FijaWhatsapp): f is 'urgencia' | 'humano' {
  return f === 'urgencia' || f === 'humano';
}

// "Regálame un tel" es para llamar (6 dic 2026 pasó a una persona solo por
// el número). Y la promo de WhatsApp es el combo.
const EN_WHATSAPP = new Map<IntencionFija, FijaWhatsapp>([
  ['whatsapp', 'telefono'],
  ['descuento', 'combo'],
]);

// Tras contestar el horario se ofrece la pizza de la casa para pedirla ya.
const OFRECEN_ANCLA: FijaWhatsapp[] = [
  'horario',
  'horarioUbicacion',
  'descuentoVolumen',
];

/** Qué tamaños mostrar en la oferta de la pizza de la casa; null = no se ofrece. */
interface Seguimiento {
  ancla: string | null;
}

/**
 * Qué se contesta sin el modelo; vacío → responde Gemini. Primero lo propio de
 * WhatsApp (anuncio, combo, tiempos) y después las preguntas comunes.
 */
export function fijasWhatsappDe(texto: string): FijaWhatsapp[] {
  const comunes = detectarIntenciones(texto);
  if (comunes.includes('humano')) return ['humano'];
  if (comunes.includes('linkPago')) return ['linkPago'];
  const propia = intencionWhatsapp(texto);
  // "El menú y precios" es el menú: ahí van las fotos y los precios.
  const pideMenu = comunes.includes('menu') || comunes.includes('pedir');
  if (pideMenu && (!propia || propia === 'precios')) return ['menu'];
  if (propia) return [propia];
  // El costo del domicilio va con el combo, que ya lo incluye.
  return comunes.map((i) =>
    i === 'domicilio' ? 'cobertura' : (EN_WHATSAPP.get(i) ?? i),
  );
}

/**
 * Lo que WhatsApp contesta con texto fijo. El 1 y 2 dic 2026 el modelo
 * preguntó "¿de qué restaurante?", inventó tiempos y mandó listas sin precios.
 */
@Injectable()
export class RespuestaFijaWhatsappService {
  constructor(
    private readonly envios: CheckoutEnviosService,
    private readonly catalog: CatalogService,
    private readonly abierto: PedidoAbiertoService,
    private readonly checkout: CheckoutWhatsappService,
  ) {}

  /** El botón "Ver el combo" del saludo. */
  verCombo(ctx: ContextoCheckout): Promise<boolean> {
    return this.combo(ctx);
  }

  /** "Ver el combo" o "Pizza para la novena" del saludo. */
  botonDelSaludo(ctx: ContextoCheckout, id: string): Promise<boolean> {
    return id === BOTON_NOVENA ? this.verNovena(ctx) : this.verCombo(ctx);
  }

  /** El botón "Pizza para la novena" del saludo: la de la casa lista para pedir. */
  async verNovena(ctx: ContextoCheckout): Promise<boolean> {
    await this.envios.texto(ctx, TEXTO_NOVENA);
    await this.ofrecerAncla(ctx, '');
    return true;
  }

  /** true si el mensaje ya quedó contestado. */
  async atender(ctx: ContextoCheckout, texto: string): Promise<boolean> {
    if (await this.antesDeLasFijas(ctx, texto)) return true;
    const fijas = fijasWhatsappDe(texto);
    if (fijas.length === 0) return this.trasElCombo(ctx, texto);
    let atendido = false;
    const seguimiento: Seguimiento = { ancla: null };
    for (const fija of fijas) {
      atendido =
        (await this.responder(ctx, fija, texto, seguimiento)) || atendido;
    }
    if (atendido && fijas.some((f) => OFRECEN_ANCLA.includes(f))) {
      seguimiento.ancla ??= '';
    }
    if (atendido && seguimiento.ancla !== null) {
      await this.ofrecerAncla(ctx, seguimiento.ancla);
    }
    return atendido;
  }

  /** La pregunta sugerida del anuncio o "1 grande" tras mostrar un producto. */
  private async antesDeLasFijas(
    ctx: ContextoCheckout,
    texto: string,
  ): Promise<boolean> {
    return (
      (await this.preguntaDeAnuncio(ctx, texto)) ||
      (await responderComboPorPrecio(this.envios, this.catalog, ctx, texto)) ||
      (await this.abierto.atenderPedidoEnCurso(ctx, texto)) ||
      this.pedidoCorto(ctx, texto)
    );
  }

  /**
   * "1 grande" justo después de mostrar un producto (su foto con "Pedir
   * ahora"): arranca el pedido de ese producto en ese tamaño, sin volver a
   * preguntar el sabor. false si no hay un producto claro o ya hay checkout.
   */
  private async pedidoCorto(
    ctx: ContextoCheckout,
    texto: string,
  ): Promise<boolean> {
    if (!leerPedidoCorto(texto) || (await this.envios.obtener(ctx))) {
      return false;
    }
    const pedido = resolverPedidoCorto(
      texto,
      await this.envios.ultimosMensajesBot(ctx),
      await this.catalog.getProductos(),
    );
    if (!pedido) return false;
    const { disponibles, noDisponibles } = await this.catalog.resolverCarrito([
      { varianteId: pedido.varianteId, cantidad: pedido.cantidad },
    ]);
    await this.checkout.iniciar(ctx, disponibles, noDisponibles, null);
    return true;
  }

  /** Pregunta sugerida del anuncio: texto fijo y la pizza de la casa lista para pedir. */
  private async preguntaDeAnuncio(
    ctx: ContextoCheckout,
    texto: string,
  ): Promise<boolean> {
    const pregunta = preguntaDeAnuncio(texto);
    if (!pregunta) return false;
    const productos = await this.catalog.getProductos();
    const respuesta =
      pregunta === 'reserva'
        ? TEXTO_RESERVA
        : pregunta === 'novena'
          ? TEXTO_NOVENA
          : pregunta === 'negocio'
            ? textoNegocio(textoCombo(productos))
            : textoPersonalizar(productos);
    if (!respuesta) return false;
    await this.envios.texto(ctx, respuesta);
    await this.ofrecerAncla(ctx, '');
    return true;
  }

  private async responder(
    ctx: ContextoCheckout,
    fija: FijaWhatsapp,
    texto: string,
    seguimiento: Seguimiento,
  ): Promise<boolean> {
    if (pasaAlEquipo(fija)) {
      await this.abierto.derivar(ctx);
      return true;
    }
    switch (fija) {
      case 'menu':
        await this.envios.catalogo(ctx);
        return true;
      case 'combo':
        return this.combo(ctx);
      case 'comboCambios':
        return this.combo(ctx, true);
      case 'precios':
      case 'precioConDomicilio':
        return this.precio(ctx, texto, seguimiento, fija);
      case 'cobertura':
        return this.cobertura(ctx);
      case 'saludo':
        return this.saludar(ctx);
      case 'gracias':
        return this.agradecer(ctx);
      default:
        return this.texto(ctx, fija, texto);
    }
  }

  private async texto(
    ctx: ContextoCheckout,
    fija: 'descuentoVolumen' | 'tiempo' | 'factura' | IntencionFija,
    consulta: string,
  ): Promise<boolean> {
    const respuesta = this.textoDe(fija, consulta);
    if (!respuesta) return false;
    await this.envios.texto(ctx, respuesta);
    // Quiere recoger el pedido: confirmado el retiro, se le muestra el menú.
    if (fija === 'retiro') await this.envios.catalogo(ctx);
    return true;
  }

  private textoDe(
    fija: 'descuentoVolumen' | 'tiempo' | 'factura' | IntencionFija,
    consulta: string,
  ): string | null {
    if (fija === 'factura') return TEXTO_SIN_FACTURA;
    if (fija === 'descuentoVolumen') return TEXTO_SIN_DESCUENTO_VOLUMEN;
    if (fija === 'tiempo') return textoTiempoEntrega();
    return textoDeIntencion(fija, new Date(), consulta);
  }

  private async combo(
    ctx: ContextoCheckout,
    preguntaCambios = false,
  ): Promise<boolean> {
    const productos = await this.catalog.getProductos();
    const texto = preguntaCambios
      ? textoComboSinCambios(productos)
      : textoCombo(productos);
    // Combo pausado o fuera del catálogo: no se ofrece (6 dic 2026 el equipo
    // tuvo que decir "ya el combo no está disponible" a quien lo tenía armado).
    if (!texto) {
      await this.envios.texto(ctx, TEXTO_COMBO_PAUSADO);
      await this.ofrecerAncla(ctx, '');
      return true;
    }
    const botones = preguntaCambios
      ? botonesComboYMenu(productos, BOTON_VER_MENU)
      : botonesCombo(productos);
    await this.envios.textoConOpciones(ctx, texto, botones);
    return true;
  }

  /**
   * Producto nombrado: su foto, precios y "Pedir ahora". Pregunta general:
   * la tabla de precios y, después, la pizza de la casa lista para pedir.
   */
  private async precio(
    ctx: ContextoCheckout,
    consulta: string,
    seguimiento: Seguimiento,
    fija: 'precios' | 'precioConDomicilio',
  ): Promise<boolean> {
    if (await this.totalDelPedido(ctx, consulta)) return true;
    if (fija === 'precioConDomicilio') {
      return this.precioConDomicilio(ctx, consulta);
    }
    const respuesta = respuestaPrecio(
      consulta,
      await this.catalog.getProductos(),
    );
    if (!respuesta) return false;
    if (respuesta.tipo === 'producto') {
      await this.ofrecer(ctx, ofertaProducto(respuesta.producto, consulta));
      return true;
    }
    // "valor" justo después de hablar de la hawaiana es el de la hawaiana
    // (6 dic 2026 recibió la tabla y la Horebs Especial).
    const enContexto = esPreguntaSuelta(consulta)
      ? await this.productoEnLaCharla(ctx)
      : null;
    if (enContexto) {
      await this.ofrecer(ctx, ofertaProducto(enContexto, consulta));
      return true;
    }
    await this.envios.textoConOpciones(ctx, respuesta.texto, [
      { id: BOTON.verMenu, titulo: 'Ver el menú' },
    ]);
    if (respuesta.tipo === 'general') seguimiento.ancla = consulta;
    return true;
  }

  /** Sin nombrar un producto y con un pedido recién hecho, el valor que pregunta es el de ese pedido. */
  private async totalDelPedido(
    ctx: ContextoCheckout,
    consulta: string,
  ): Promise<boolean> {
    const productos = await this.catalog.getProductos();
    if (buscarProductoUnico(consulta, productos).encontrado) return false;
    return this.abierto.contarTotal(ctx);
  }

  /** El precio del producto nombrado (o del que se viene hablando) más el domicilio. */
  private async precioConDomicilio(
    ctx: ContextoCheckout,
    consulta: string,
  ): Promise<boolean> {
    const productos = await this.catalog.getProductos();
    const producto =
      buscarProductoUnico(consulta, productos).encontrado ??
      (await this.productoEnLaCharla(ctx));
    if (!producto) return this.cobertura(ctx);
    await this.ofrecer(
      ctx,
      ofertaProducto(producto, consulta, undefined, true),
    );
    return true;
  }

  private async productoEnLaCharla(
    ctx: ContextoCheckout,
  ): Promise<ProductoDto | null> {
    return productoEnContexto(
      await this.envios.ultimosMensajesBot(ctx),
      await this.catalog.getProductos(),
    );
  }

  /** La pizza de la casa con sus botones; nada si está cerrado o no está en el catálogo. */
  private async ofrecerAncla(
    ctx: ContextoCheckout,
    consulta: string,
  ): Promise<void> {
    if (estadoAtencion(new Date()) === 'cerrado') return;
    const ancla = productoAncla(await this.catalog.getProductos());
    if (!ancla) return;
    await this.ofrecer(
      ctx,
      ofertaProducto(ancla, consulta, '⭐ La firma de la casa'),
    );
  }

  private async ofrecer(
    ctx: ContextoCheckout,
    oferta: OfertaPedir,
  ): Promise<void> {
    this.envios.marcarInteres(ctx, oferta.productoId);
    await this.envios.tarjeta(ctx, oferta);
  }

  private async cobertura(ctx: ContextoCheckout): Promise<boolean> {
    const productos = await this.catalog.getProductos();
    const combo = textoCombo(productos);
    if (!combo) {
      await this.envios.texto(ctx, textoDomicilio());
      return true;
    }
    // Dic 2026: 12 de 18 chats del anuncio de "área de entrega" no escribieron
    // más y ninguno compró; la respuesta solo traía los botones del combo.
    await this.envios.textoConOpciones(
      ctx,
      `${textoDomicilio()}\n\n${combo}`,
      botonesComboYMenu(productos, BOTON_VER_MENU),
    );
    await this.ofrecerAncla(ctx, '');
    return true;
  }

  private async trasElCombo(
    ctx: ContextoCheckout,
    texto: string,
  ): Promise<boolean> {
    const [ultimo] = await this.envios.ultimosMensajesBot(ctx);
    if (!mostroElCombo(ultimo)) return false;
    const respuesta = respuestaTrasElCombo(
      texto,
      await this.catalog.getProductos(),
    );
    if (!respuesta) return false;
    if (respuesta.tipo === 'cambios') {
      await this.envios.texto(ctx, TEXTO_COMBO_SIN_CAMBIOS);
      return true;
    }
    return this.checkout.manejar(ctx, {
      tipo: 'boton',
      id: `${PREFIJO_COMBO}${respuesta.varianteId}`,
    });
  }

  /**
   * Con un pedido en curso, su estado; si la bienvenida acaba de salir
   * ("Hola" y "Buenas tarde" seguidos, 6 dic 2026), una versión corta.
   */
  private async saludar(ctx: ContextoCheckout): Promise<boolean> {
    if (await this.abierto.saludarConPedidoEnCurso(ctx)) return true;
    const [ultimo] = await this.envios.ultimosMensajesBot(ctx);
    const yaSaludo = ultimo?.startsWith(
      textoSaludo().slice(0, LARGO_INICIO_SALUDO),
    );
    await this.envios.botones(
      ctx,
      yaSaludo ? TEXTO_SALUDO_CORTO : textoSaludo(),
      await this.botonesSaludo(),
    );
    return true;
  }

  private async botonesSaludo(): Promise<BotonRespuesta[]> {
    const hayCombo = textoCombo(await this.catalog.getProductos()) !== null;
    const novena = esTemporadaNovena(new Date());
    return BOTONES_SALUDO.filter(
      (b) =>
        (hayCombo || b.id !== BOTON_VER_COMBO) &&
        (novena || b.id !== BOTON_NOVENA),
    );
  }

  /** Un "ok" a una pregunta del bot es un sí: eso lo entiende el modelo, no este texto. */
  private async agradecer(ctx: ContextoCheckout): Promise<boolean> {
    const [ultimo] = await this.envios.ultimosMensajesBot(ctx);
    if (ultimo === undefined || ultimo.includes('?')) return false;
    // Un solo "con gusto" por tanda: 11 de ellos en 6 chats (9 al 11 dic 2026).
    if (ultimo.startsWith(textoGracias())) return true;
    await this.envios.texto(ctx, textoGracias());
    return true;
  }
}
