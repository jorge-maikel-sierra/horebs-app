import { Injectable } from '@nestjs/common';
import {
  CatalogService,
  entraEnCatalogoMeta,
  type ProductoDto,
} from '../catalog/catalog.service';
import { esAdicional } from './adicionales';
import { obtenerCapacidades } from './capacidades-canal';
import { textoDe } from './datos-pedido-bot';
import type { CanalMensajeria } from './conversaciones.tipos';
import { ConversacionesService } from './conversaciones.service';
import { ConversionesMetaService } from './conversiones-meta.service';
import type { PasoFunctionCall } from './gemini-cliente.service';
import { NOMBRE_NEGOCIO } from './gemini-prompt';
import { TEXTO_SIN_CATALOGO } from './mensajes-interactivos';
import type { ContextoHerramienta } from './herramientas-bot.tipos';
import { MetaGraphService } from './meta-graph.service';
import {
  elegirProductos,
  seccionesPorCategoria,
  tarjetasDe,
} from './seleccion-productos';
import { textoPreciosGenerales } from './precios-bot';

const VITRINA =
  /^(Productos mostrados|Menú enviado|Precios de nuestras pizzas)/;
// 7 dic 2026: con el menú ya en pantalla, "una hawayana personal y una
// gaseosa" y "¿cuántas porciones trae la grande?" recibían los rangos de
// precios y la pregunta o el pedido quedaban sin atender. La primera vez se le
// devuelve esto al modelo para que conteste lo concreto.
export const RESULTADO_VITRINA_REPETIDA =
  'No se mandó nada: el cliente ya tiene el menú en pantalla con fotos y precios. No vuelvas a usar mostrar_productos ni enviar_catalogo en esta respuesta. Contestá lo concreto de su último mensaje: si pregunta porciones o tamaños usá obtener_tamanos_pizza; si nombra o pide un producto usá consultar_producto con ese producto y anotalo en el pedido; si no queda claro qué quiere, preguntale en una línea qué sabor y qué tamaño quiere.';

/** true: la herramienta ya mandó el mensaje; texto: resultado para el modelo; false: no era de envío. */
export type EnvioHerramienta = boolean | string;
const TEXTO_TOCA_PRODUCTO =
  'Toca un producto para ver el detalle y agrégalo al carrito 🛒';

/** En WhatsApp la lista nativa no muestra precios: van en el cuerpo. */
function cuerpoDeLista(
  canal: CanalMensajeria,
  productos: ProductoDto[],
): string {
  const precios =
    canal === 'whatsapp' ? textoPreciosGenerales(productos) : null;
  return precios ? `${precios}\n\n${TEXTO_TOCA_PRODUCTO}` : TEXTO_TOCA_PRODUCTO;
}

/**
 * Las herramientas del modelo que mandan su propio mensaje a WhatsApp
 * (`enviar_catalogo` y `mostrar_productos`): el modelo no redacta nada de lo
 * que ve el cliente en estos casos.
 */
@Injectable()
export class EnvioHerramientasService {
  constructor(
    private readonly catalog: CatalogService,
    private readonly metaGraph: MetaGraphService,
    private readonly conversaciones: ConversacionesService,
    private readonly conversiones: ConversionesMetaService,
  ) {}

  /**
   * Registra lo enviado y guarda la interacción. Devuelve true si la
   * llamada era una de esas dos herramientas (no queda nada por responder),
   * o el resultado para el modelo si la lista ya estaba en pantalla y todavía
   * no se le avisó en este turno (`yaAvisado`).
   */
  async mandoElMensaje(
    llamada: PasoFunctionCall,
    ctx: ContextoHerramienta,
    interaccionId: string,
    yaAvisado = false,
  ): Promise<EnvioHerramienta> {
    const { canal, identificadorExterno, conversacionId } = ctx;
    let registro: string | null;
    if (llamada.name === 'enviar_catalogo') {
      registro = await this.enviarMenu(canal, identificadorExterno);
    } else if (llamada.name === 'mostrar_productos') {
      if (await this.vitrinaEnPantalla(ctx)) {
        if (!yaAvisado) return RESULTADO_VITRINA_REPETIDA;
        await this.preciosEnTexto(ctx);
        await this.guardarInteraccion(ctx, interaccionId);
        return true;
      }
      const mostrados = await this.enviarProductos(
        canal,
        identificadorExterno,
        textoDe(llamada.arguments.consulta),
      );
      registro =
        mostrados.length > 0
          ? `Productos mostrados: ${mostrados.join(', ')}`
          : null;
    } else {
      return false;
    }
    if (registro) {
      await this.conversaciones.registrarMensaje(
        conversacionId,
        'saliente_bot',
        registro,
      );
    }
    await this.guardarInteraccion(ctx, interaccionId);
    return true;
  }

  private guardarInteraccion(
    ctx: ContextoHerramienta,
    interaccionId: string,
  ): Promise<void> {
    return this.conversaciones.guardarInteraccionGemini(
      ctx.canal,
      ctx.identificadorExterno,
      interaccionId,
    );
  }

  /** WhatsApp: lo último que mandó el bot fue el menú, la lista o los precios. */
  private async vitrinaEnPantalla(ctx: ContextoHerramienta): Promise<boolean> {
    if (ctx.canal !== 'whatsapp') return false;
    const mensajes = await this.conversaciones.listarMensajes(
      ctx.conversacionId,
    );
    const ultimo = mensajes
      .filter((m) => m.direccion === 'saliente_bot')
      .at(-1);
    return ultimo !== undefined && VITRINA.test(ultimo.texto);
  }

  /** Si el modelo insiste con la lista, van los precios en texto en vez de repetirla. */
  private async preciosEnTexto(ctx: ContextoHerramienta): Promise<void> {
    const precios = textoPreciosGenerales(await this.catalog.getProductos());
    if (!precios) return;
    const texto = `${precios}\nToca un producto del menú de arriba o escríbeme el sabor y el tamaño 🍕`;
    await this.metaGraph.enviarMensajeSesion(
      ctx.canal,
      ctx.identificadorExterno,
      texto,
    );
    await this.conversaciones.registrarMensaje(
      ctx.conversacionId,
      'saliente_bot',
      texto,
    );
  }

  /** El menú: catálogo nativo en WhatsApp; tarjetas dentro del chat en Messenger e Instagram. */
  async enviarMenu(
    canal: CanalMensajeria,
    identificadorExterno: string,
  ): Promise<string | null> {
    if (canal !== 'whatsapp') {
      return this.menuSocial(canal, identificadorExterno);
    }
    const enviado = await this.metaGraph.enviarCatalogo(
      canal,
      identificadorExterno,
      await this.retailerIdMiniatura(),
    );
    if (enviado === 'catalogo') {
      this.conversiones.avisarConversacion(
        'ViewContent',
        canal,
        identificadorExterno,
      );
    }
    return enviado === 'catalogo'
      ? 'Menú enviado como catálogo de WhatsApp.'
      : TEXTO_SIN_CATALOGO;
  }

  /**
   * Messenger e Instagram no tienen el catálogo de WhatsApp y el cliente no
   * debe salir del chat: se manda un carrusel con los primeros productos y
   * después las categorías como opciones rápidas (al tocar una, el modelo
   * muestra los productos de esa categoría con `mostrar_productos`).
   */
  async menuSocial(
    canal: CanalMensajeria,
    identificadorExterno: string,
  ): Promise<string | null> {
    const [productos, categorias] = await Promise.all([
      this.catalog.getProductos(),
      this.catalog.getCategorias(),
    ]);
    const tarjetas = tarjetasDe(
      productos,
      obtenerCapacidades(canal).maxElementosTarjetas,
    );
    if (tarjetas.length === 0) return null;
    await this.metaGraph.enviarTarjetasProductos(
      canal,
      identificadorExterno,
      tarjetas,
    );
    this.conversiones.avisarConversacion(
      'ViewContent',
      canal,
      identificadorExterno,
    );
    const conProductos = categorias.filter((c) =>
      productos.some((p) => p.categoria_id === c.id && !esAdicional(p.nombre)),
    );
    if (conProductos.length > 1) {
      await this.metaGraph.enviarBotones(
        canal,
        identificadorExterno,
        '¿Quieres ver una categoría en particular? 👇',
        conProductos.map((c) => ({ id: `cat:${c.id}`, titulo: c.nombre })),
      );
    }
    return `Menú enviado dentro del chat: ${tarjetas.map((t) => t.nombre).join(', ')}.`;
  }

  /** Los productos de una categoría como tarjetas dentro del chat. null si no hay ninguno. */
  async categoriaSocial(
    canal: CanalMensajeria,
    identificadorExterno: string,
    categoriaId: string,
  ): Promise<string | null> {
    const productos = (await this.catalog.getProductos()).filter(
      (p) => p.categoria_id === categoriaId,
    );
    const tarjetas = tarjetasDe(
      productos,
      obtenerCapacidades(canal).maxElementosTarjetas,
    );
    if (tarjetas.length === 0) return null;
    await this.metaGraph.enviarTarjetasProductos(
      canal,
      identificadorExterno,
      tarjetas,
    );
    return `Productos mostrados: ${tarjetas.map((t) => t.nombre).join(', ')}`;
  }

  /** Unos productos puntuales (las más pedidas) como tarjetas dentro del chat. null si no hay ninguno. */
  async tarjetasSocial(
    canal: CanalMensajeria,
    identificadorExterno: string,
    productos: ProductoDto[],
  ): Promise<string | null> {
    const tarjetas = tarjetasDe(
      productos,
      obtenerCapacidades(canal).maxElementosTarjetas,
    );
    if (tarjetas.length === 0) return null;
    await this.metaGraph.enviarTarjetasProductos(
      canal,
      identificadorExterno,
      tarjetas,
    );
    this.conversiones.avisarConversacion(
      'ViewContent',
      canal,
      identificadorExterno,
    );
    return `Productos mostrados: ${tarjetas.map((t) => t.nombre).join(', ')}`;
  }

  /** Variante del primer producto destacado del catálogo, para la portada. */
  private async retailerIdMiniatura(): Promise<string | undefined> {
    const productos = await this.catalog.getProductos();
    return productos.find(entraEnCatalogoMeta)?.variantes[0]?.id;
  }

  /**
   * Elige los productos que matchean `consulta`: primero por categoría
   * ("pizzas", "bebidas"), después por palabras del nombre/descripción
   * ordenadas por puntaje; si nada matchea o viene vacía, se usa el orden
   * por defecto de getProductos() (destacado primero — los productos ancla
   * confirmados en CLAUDE.md). En WhatsApp va como lista nativa del
   * catálogo agrupada por categoría; si no se puede, hasta 3 tarjetas.
   * Devuelve los nombres de lo que se mostró.
   */
  private async enviarProductos(
    canal: CanalMensajeria,
    identificadorExterno: string,
    consulta: string,
  ): Promise<string[]> {
    const [productos, categorias] = await Promise.all([
      this.catalog.getProductos(),
      this.catalog.getCategorias(),
    ]);
    if (productos.length === 0) return [];

    const elegidos = elegirProductos(productos, categorias, consulta);
    const tarjetas =
      canal === 'whatsapp'
        ? tarjetasDe(elegidos)
        : tarjetasDe(elegidos, obtenerCapacidades(canal).maxElementosTarjetas);
    const secciones = seccionesPorCategoria(elegidos, categorias);

    const enviado = await this.metaGraph.enviarListaProductos(
      canal,
      identificadorExterno,
      {
        encabezado:
          secciones.length === 1 ? secciones[0].titulo : NOMBRE_NEGOCIO,
        cuerpo: cuerpoDeLista(canal, productos),
        secciones: secciones.map((s) => ({
          titulo: s.titulo,
          retailerIds: s.productos.flatMap((p) => p.variantes.map((v) => v.id)),
        })),
      },
      tarjetas,
    );
    return enviado === 'lista'
      ? secciones.flatMap((s) => s.productos.map((p) => p.nombre))
      : tarjetas.map((t) => t.nombre);
  }
}
