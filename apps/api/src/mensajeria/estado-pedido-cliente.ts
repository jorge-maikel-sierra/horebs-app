import { TIEMPO_ENTREGA_APROX } from '../common/contacto';
import { idCortoPedido } from '../common/pedido-numero';
import { normalizarConsulta } from './intenciones-whatsapp';

/**
 * "¿Ya salió?", "¿cuánto falta?": se contesta con el estado real del último
 * pedido, sin el modelo. El 27 nov 2026 el modelo consultó el pedido
 * (entregado), lo ignoró y armó uno nuevo duplicado.
 */

// "Amigo la pizza si va a venir", "si viene", "en cuanto llega" (6 dic 2026):
// el modelo contestó "ya va en camino" sin que hubiera salido.
// "Se demora ??" (8 dic 2026): el modelo dijo "ya fue entregado" de una venta
// de caja, que nace entregada aunque el domicilio no haya salido.
const PREGUNTA_POR_EL_PEDIDO =
  /^(ya )?se (demora|tarda)\w*[\s?]*$|\b(se )?(demora|tarda)\w* mucho\w*|\bya paso (media|una) hora|\b(ya (salio|viene|va|vienen|despacharon|lo (enviaron|mandaron|despacharon))|cuanto (le )?falta|como va (mi|el) pedido|donde va (mi|el) pedido|estado de (mi|el) pedido|ya (casi )?llega|por donde va|ya esta (listo|en camino)|mi pedido\??$|(si|cuando) (va a )?(viene|venir|llega|llegar)[\s?]*$|en cuanto (llega|me llega)|(la pizza|el pedido|mi pizza) (si )?(viene|va a venir|va a llegar))/;

// "Hola, se demora?" (14 dic 2026) no calzaba por el saludo y el chat pasó a
// una persona, que contestó 15 minutos después; el cliente mandó 7 mensajes.
const SALUDO_INICIAL =
  /^((hola|holaa+|buenas|buenos dias|buenas tardes|buenas noches|oye|amigo|amiga|disculpa|disculpe|perdon|por favor|porfa)[\s,.!]+)+/;

export function esPreguntaPorElPedido(texto: string): boolean {
  const t = normalizarConsulta(texto).replace(SALUDO_INICIAL, '');
  return PREGUNTA_POR_EL_PEDIDO.test(t);
}

export interface PedidoDelCliente {
  id: string;
  estado: string;
  modalidad: string;
  /** 'pos' si lo registró la caja: nace entregado y no tiene más estados. */
  canal?: string;
}

/**
 * Texto fijo según el estado. `derivar` cuando el estado no calza con la
 * pregunta (figura entregado o cancelado y el cliente pregunta si ya salió):
 * eso lo revisa una persona.
 */
export function respuestaEstadoPedido(p: PedidoDelCliente): {
  texto: string;
  derivar: boolean;
} {
  const numero = `#${idCortoPedido(p.id)}`;
  if (p.canal === 'pos') {
    return {
      texto: `Tu pedido ${numero} lo tiene el equipo 🔥 Ya les aviso que preguntas por él para que te digan cómo va.`,
      derivar: true,
    };
  }
  switch (p.estado) {
    case 'pendiente':
      return {
        texto: `Recibimos tu pedido ${numero} ✅ Está por confirmarse en cocina y te aviso por aquí apenas avance. El tiempo aproximado es de ${TIEMPO_ENTREGA_APROX}.`,
        derivar: false,
      };
    case 'confirmado':
    case 'en_preparacion':
      return {
        texto: `Tu pedido ${numero} ya se está preparando 🔥 Te aviso por aquí cuando ${p.modalidad === 'domicilio' ? 'salga' : 'esté listo'}.`,
        derivar: false,
      };
    case 'en_camino':
      return {
        texto: `Tu pedido ${numero} ya va en camino 🛵`,
        derivar: false,
      };
    case 'entregado':
      return {
        texto: `Tu pedido ${numero} figura como entregado. Si todavía no te llega, ya le avisé al equipo para que lo revise 🙏`,
        derivar: true,
      };
    default:
      return {
        texto: `Tu pedido ${numero} figura como cancelado. Ya le avisé al equipo para que lo revise contigo 🙏`,
        derivar: true,
      };
  }
}
