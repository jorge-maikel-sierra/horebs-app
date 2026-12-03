import { Injectable } from '@nestjs/common';
import { CatalogService } from '../catalog/catalog.service';
import { CheckoutEnviosService } from './checkout-envios.service';
import {
  BOTON,
  PREFIJO_COMBO,
  type ContextoCheckout,
} from './checkout-whatsapp';
import { CheckoutWhatsappService } from './checkout-whatsapp.service';
import { mostroElCombo, respuestaTrasElCombo } from './combo-contexto';
import { URL_CATALOGO } from './gemini-prompt';
import {
  intencionWhatsapp,
  type IntencionWhatsapp,
} from './intenciones-whatsapp';
import { PasoAEquipoService } from './paso-a-equipo.service';
import { botonesCombo, textoCombo, textoPrecio } from './precios-bot';
import {
  detectarIntenciones,
  textoDeIntencion,
  textoDomicilio,
  textoGracias,
  textoSaludo,
  type IntencionFija,
} from './respuestas-fijas';
import {
  BOTONES_SALUDO,
  TEXTO_COMBO_SIN_CAMBIOS,
  TEXTO_SIN_DESCUENTO_VOLUMEN,
  textoEnlaceCatalogo,
  textoTiempoEntrega,
} from './textos-whatsapp';

export type FijaWhatsapp = IntencionWhatsapp | IntencionFija;

function pasaAlEquipo(f: FijaWhatsapp): f is 'urgencia' | 'humano' {
  return f === 'urgencia' || f === 'humano';
}

// El cliente ya está en WhatsApp: pedir "el número de WhatsApp" es otra cosa.
const SIN_RESPUESTA_FIJA: IntencionFija[] = ['whatsapp'];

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
  return comunes
    .filter((i) => !SIN_RESPUESTA_FIJA.includes(i))
    .map((i) => (i === 'domicilio' ? 'cobertura' : i));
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
    private readonly equipo: PasoAEquipoService,
    private readonly checkout: CheckoutWhatsappService,
  ) {}

  /** El botón "Ver el combo" del saludo. */
  verCombo(ctx: ContextoCheckout): Promise<boolean> {
    return this.combo(ctx);
  }

  /** true si el mensaje ya quedó contestado. */
  async atender(ctx: ContextoCheckout, texto: string): Promise<boolean> {
    const fijas = fijasWhatsappDe(texto);
    if (fijas.length === 0) return this.trasElCombo(ctx, texto);
    let atendido = false;
    for (const fija of fijas) {
      atendido = (await this.responder(ctx, fija, texto)) || atendido;
    }
    return atendido;
  }

  private async responder(
    ctx: ContextoCheckout,
    fija: FijaWhatsapp,
    texto: string,
  ): Promise<boolean> {
    if (pasaAlEquipo(fija)) {
      await this.equipo.derivar(ctx);
      return true;
    }
    switch (fija) {
      case 'menu':
        await this.envios.catalogo(ctx, URL_CATALOGO);
        return true;
      case 'combo':
      case 'comboCambios':
      case 'descuento':
        return this.combo(ctx);
      case 'precios':
        return this.precio(ctx, texto);
      case 'cobertura':
        return this.cobertura(ctx);
      case 'saludo':
        await this.envios.botones(ctx, textoSaludo(), BOTONES_SALUDO);
        return true;
      case 'gracias':
        return this.agradecer(ctx);
      default:
        return this.texto(ctx, fija);
    }
  }

  private async texto(
    ctx: ContextoCheckout,
    fija: 'descuentoVolumen' | 'enlaceCatalogo' | 'tiempo' | IntencionFija,
  ): Promise<boolean> {
    const respuesta = this.textoDe(fija);
    if (!respuesta) return false;
    await this.envios.texto(ctx, respuesta);
    return true;
  }

  private textoDe(
    fija: 'descuentoVolumen' | 'enlaceCatalogo' | 'tiempo' | IntencionFija,
  ): string | null {
    if (fija === 'descuentoVolumen') return TEXTO_SIN_DESCUENTO_VOLUMEN;
    if (fija === 'enlaceCatalogo') return textoEnlaceCatalogo(URL_CATALOGO);
    if (fija === 'tiempo') return textoTiempoEntrega();
    return textoDeIntencion(fija, new Date());
  }

  private async combo(ctx: ContextoCheckout): Promise<boolean> {
    const productos = await this.catalog.getProductos();
    const texto = textoCombo(productos);
    // Sin combo en el catálogo, una promoción la contesta el modelo.
    if (!texto) return false;
    await this.envios.textoConOpciones(ctx, texto, botonesCombo(productos));
    return true;
  }

  private async precio(
    ctx: ContextoCheckout,
    consulta: string,
  ): Promise<boolean> {
    const texto = textoPrecio(consulta, await this.catalog.getProductos());
    if (!texto) return false;
    await this.envios.textoConOpciones(ctx, texto, [
      { id: BOTON.verMenu, titulo: 'Ver el menú' },
    ]);
    return true;
  }

  private async cobertura(ctx: ContextoCheckout): Promise<boolean> {
    const productos = await this.catalog.getProductos();
    const combo = textoCombo(productos);
    if (!combo) {
      await this.envios.texto(ctx, textoDomicilio());
      return true;
    }
    await this.envios.textoConOpciones(
      ctx,
      `${textoDomicilio()}\n\n${combo}`,
      botonesCombo(productos),
    );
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

  /** Un "ok" a una pregunta del bot es un sí: eso lo entiende el modelo, no este texto. */
  private async agradecer(ctx: ContextoCheckout): Promise<boolean> {
    const [ultimo] = await this.envios.ultimosMensajesBot(ctx);
    if (ultimo === undefined || ultimo.includes('?')) return false;
    await this.envios.texto(ctx, textoGracias());
    return true;
  }
}
