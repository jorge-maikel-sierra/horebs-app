import { ENLACE_RESENA_GOOGLE } from '../common/contacto';
import { idCortoPedido } from '../common/pedido-numero';
import { HORAS_POR_DIA, MS_POR_HORA } from '../common/tiempo';
import type { MensajeConversacion } from './conversaciones.tipos';

/** Ventana gratis de WhatsApp para mensajes de sesión. */
export const VENTANA_SESION_MS = HORAS_POR_DIA * MS_POR_HORA;
// La invitación a repetir sale en la última hora de la ventana: sin
// plantilla paga, después de las 24h ya no se le puede escribir.
const INICIO_RECOMPRA_MS = (HORAS_POR_DIA - 1) * MS_POR_HORA;

export interface PuntosRecompra {
  /** Puntos que sumó el pedido entregado. */
  ganados: number;
  /** Saldo actual del cliente. */
  saldo: number;
  valorPuntoPesos: number;
  minimoCanje: number;
}

function pesos(valor: number): string {
  return `$${valor.toLocaleString('es-CO')}`;
}

/**
 * Invitación a repetir, al día siguiente de la compra. Los puntos van acá y
 * no en el resumen del pedido: son la excusa para volver a comprar.
 */
export function textoRecompra(puntos: PuntosRecompra | null): string {
  const lineaPuntos =
    puntos && (puntos.ganados > 0 || puntos.saldo > 0)
      ? puntos.saldo >= puntos.minimoCanje
        ? `⭐ Con esa compra sumaste ${puntos.ganados} puntos y ya tienes ${puntos.saldo}: son *${pesos(puntos.saldo * puntos.valorPuntoPesos)}* para tu próxima compra.`
        : `⭐ Con esa compra sumaste ${puntos.ganados} puntos y ya vas en ${puntos.saldo}. Desde ${puntos.minimoCanje} los puedes cambiar por descuento.`
      : null;
  return [
    '¿Qué tal estuvo tu pedido? 🍕',
    lineaPuntos,
    'Si te quedaste con ganas, repítelo con un toque 👇',
  ]
    .filter((l) => l !== null)
    .join('\n');
}

export interface PedidoParaAviso {
  id: string;
  estado: string;
  modalidad: string;
  direccionEntrega: string | null;
}

/**
 * Texto fijo por estado — nunca lo escribe el modelo. null para estados
 * sin aviso (pendiente: el cliente ya recibió la confirmación del pedido).
 */
export function textoAvisoEstado(
  p: PedidoParaAviso,
  conIncidente = false,
): string | null {
  const numero = `#${idCortoPedido(p.id)}`;
  switch (p.estado) {
    case 'confirmado':
      return `✅ ¡Confirmamos tu pedido *${numero}*! Ya lo estamos preparando.`;
    case 'en_preparacion':
      return `🔥 Tu pedido *${numero}* ya está en el horno.`;
    case 'en_camino':
      return p.direccionEntrega
        ? `🛵 Tu pedido *${numero}* va en camino a ${p.direccionEntrega}.`
        : `🛵 Tu pedido *${numero}* va en camino.`;
    case 'entregado':
      return [
        p.modalidad === 'domicilio'
          ? `¡Que lo disfrutes! 🍕 Gracias por pedirnos.`
          : `🍕 Tu pedido *${numero}* está listo. ¡Que lo disfrutes!`,
        // Un cliente con un problema no recibe el enlace de reseña (10 dic 2026,
        // pedido equivocado a un alérgico).
        conIncidente
          ? null
          : `⭐ Si te gustó, nos ayudas mucho con tu reseña en Google: ${ENLACE_RESENA_GOOGLE}`,
      ]
        .filter((l) => l !== null)
        .join('\n\n');
    case 'cancelado':
      return `Tu pedido *${numero}* fue cancelado. Si es un error, escríbenos por acá.`;
    default:
      return null;
  }
}

const HORAS_INCIDENTE = 3;
const QUEJA =
  /\b(equivocad\w*|alergi\w*|no es (el|mi) pedido|ese pedido no|mal|frio|fria|crudo|quemad\w*|incompleto|demor\w*|reclamo|queja)\b/;

/**
 * Hubo un problema con el pedido: en las últimas horas el cliente mandó una
 * imagen o escribió una queja. En ese caso no se le pide la reseña.
 */
export function hayIncidenteReciente(
  mensajes: MensajeConversacion[],
  ahora: Date,
): boolean {
  const desde = ahora.getTime() - HORAS_INCIDENTE * MS_POR_HORA;
  return mensajes.some(
    (m, i) =>
      m.direccion === 'entrante' &&
      Date.parse(m.created_at) >= desde &&
      (esImagenQueNoEsComprobante(m, mensajes.slice(i + 1)) ||
        QUEJA.test(sinTildes(m.texto))),
  );
}

function sinTildes(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

// La foto del comprobante de transferencia no es una queja: el bot la
// reconoce y contesta "Recibido el comprobante".
function esImagenQueNoEsComprobante(
  m: MensajeConversacion,
  siguientes: MensajeConversacion[],
): boolean {
  if (!m.media_tipo || m.media_tipo === 'sticker') return false;
  const respuesta = siguientes.find((x) => x.direccion === 'saliente_bot');
  return !respuesta?.texto.includes('Recibido el comprobante');
}

/** ¿El cliente escribió hace menos de 24h? Fuera de eso Meta descarta el mensaje. */
export function dentroDeLaVentana(
  ultimaInteraccion: Date,
  ahora: Date,
): boolean {
  return ahora.getTime() - ultimaInteraccion.getTime() < VENTANA_SESION_MS;
}

/** Última hora de la ventana: entre 23h y 24h desde el último mensaje del cliente. */
export function enVentanaDeRecompra(
  ultimaInteraccion: Date,
  ahora: Date,
): boolean {
  const transcurrido = ahora.getTime() - ultimaInteraccion.getTime();
  return transcurrido >= INICIO_RECOMPRA_MS && transcurrido < VENTANA_SESION_MS;
}

export const LARGO_WA_ID_COLOMBIA = 12;

/** clientes.telefono se guarda local (3187592616); WhatsApp usa 573187592616. */
export function waId(telefonoLocal: string): string {
  const digitos = telefonoLocal.replace(/\D/g, '');
  return digitos.startsWith('57') && digitos.length === LARGO_WA_ID_COLOMBIA
    ? digitos
    : `57${digitos}`;
}
