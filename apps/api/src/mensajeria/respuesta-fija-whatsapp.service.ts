import { Injectable } from '@nestjs/common';
import { CheckoutEnviosService } from './checkout-envios.service';
import type { ContextoCheckout } from './checkout-whatsapp';
import { URL_CATALOGO } from './gemini-prompt';
import {
  detectarIntenciones,
  textoGracias,
  textoUbicacion,
} from './respuestas-fijas';

export type FijaWhatsapp = 'menu' | 'ubicacion' | 'gracias';

/**
 * Las pocas preguntas de WhatsApp que se contestan sin el modelo. El 1 dic
 * 2026 el modelo le preguntó a un cliente "¿de qué restaurante?" al pedirle el
 * menú, y a otro lo trató como un pedido nuevo al decir "Ok" tras su pedido.
 * Solo cuando el mensaje es eso y nada más: lo demás sigue siendo del modelo.
 */
export function fijaWhatsappDe(texto: string): FijaWhatsapp | null {
  const intenciones = detectarIntenciones(texto);
  if (intenciones.length === 1 && intenciones[0] === 'gracias') {
    return 'gracias';
  }
  const soloMenuYPrecios = intenciones.every(
    (i) => i === 'menu' || i === 'precios',
  );
  if (intenciones.includes('menu') && soloMenuYPrecios) return 'menu';
  if (intenciones.length === 1 && intenciones[0] === 'ubicacion') {
    return 'ubicacion';
  }
  return null;
}

@Injectable()
export class RespuestaFijaWhatsappService {
  constructor(private readonly envios: CheckoutEnviosService) {}

  /** true si el mensaje ya quedó contestado. */
  async atender(ctx: ContextoCheckout, texto: string): Promise<boolean> {
    const fija = fijaWhatsappDe(texto);
    if (fija === 'menu') {
      await this.envios.catalogo(ctx, URL_CATALOGO);
      return true;
    }
    if (fija === 'ubicacion') {
      await this.envios.texto(ctx, textoUbicacion());
      return true;
    }
    if (fija === 'gracias') return this.agradecer(ctx);
    return false;
  }

  /** Un "ok" a una pregunta del bot es un sí: eso lo entiende el modelo, no este texto. */
  private async agradecer(ctx: ContextoCheckout): Promise<boolean> {
    const [ultimo] = await this.envios.ultimosMensajesBot(ctx);
    if (ultimo === undefined || ultimo.includes('?')) return false;
    await this.envios.texto(ctx, textoGracias());
    return true;
  }
}
