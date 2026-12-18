import type {
  CanalMensajeria,
  DireccionMensaje,
} from './conversaciones.service';
import { idCortoPedido } from '../common/pedido-numero';

export interface DatosAvisoDerivacion {
  canal: CanalMensajeria;
  identificadorExterno: string;
  /** Solo WhatsApp expone el teléfono real (wa_id, ej. 573187592616). */
  telefono: string | null;
  /** Mensajes del pedido actual, en orden — sin los de derivaciones viejas. */
  mensajes: { direccion: DireccionMensaje; texto: string }[];
  /** Presente cuando el bot ya creó el pedido en el sistema (checkout con botones). */
  pedido?: { id: string; total: number; metodoPago: string };
  motivo?: string;
}

const URL_PANEL_SEGUIMIENTO = 'https://pizzeriahorebs.shop/admin/seguimiento';
const URL_PANEL_PEDIDOS = 'https://pizzeriahorebs.shop/admin/pedidos';
const INICIO_RESUMEN = '*Resumen de tu pedido*';
const LARGO_ULTIMO_MENSAJE_WHATSAPP = 120;

/** "573187592616" → "+57 318 759 2616"; otro formato queda igual. */
function telefonoLegible(waId: string): string {
  const m = /^57(\d{3})(\d{3})(\d{4})$/.exec(waId);
  return m ? `+57 ${m[1]} ${m[2]} ${m[3]}` : `+${waId}`;
}

/** Lo que se extrae de la conversación para el aviso. */
interface ContextoAviso {
  pedido: DatosAvisoDerivacion['pedido'];
  nombre: string | null;
  total: string | null;
  ultimoDelCliente: string | null;
  contacto: string;
  linkWhatsapp: string | null;
  numeroPedido: string | null;
  urlPanel: string;
  motivo?: string;
}

function ultimoMensaje(
  mensajes: DatosAvisoDerivacion['mensajes'],
  esDeInteres: (m: DatosAvisoDerivacion['mensajes'][number]) => boolean,
): string | null {
  return [...mensajes].reverse().find(esDeInteres)?.texto ?? null;
}

/** Nombre y total que el código dejó escrito en el resumen del pedido. */
function datosDelResumen(resumen: string | null): {
  nombre: string | null;
  total: string | null;
} {
  if (!resumen) return { nombre: null, total: null };
  return {
    nombre: /^Cliente: (.+)$/m.exec(resumen)?.[1] ?? null,
    total: /\*Total: (\$[\d.]+)\*/.exec(resumen)?.[1] ?? null,
  };
}

function contactoDe(datos: DatosAvisoDerivacion): string {
  return datos.telefono
    ? telefonoLegible(datos.telefono)
    : `${datos.canal} ${datos.identificadorExterno}`;
}

function contextoDelAviso(datos: DatosAvisoDerivacion): ContextoAviso {
  const resumen = ultimoMensaje(
    datos.mensajes,
    (m) => m.direccion === 'saliente_bot' && m.texto.startsWith(INICIO_RESUMEN),
  );
  const { nombre, total } = datosDelResumen(resumen);
  const contacto = contactoDe(datos);
  const pedido = datos.pedido;
  return {
    pedido,
    nombre,
    total,
    ultimoDelCliente: ultimoMensaje(
      datos.mensajes,
      (m) => m.direccion === 'entrante',
    ),
    contacto,
    linkWhatsapp: datos.telefono ? `https://wa.me/${datos.telefono}` : null,
    numeroPedido: pedido ? `#${idCortoPedido(pedido.id)}` : null,
    urlPanel: pedido ? URL_PANEL_PEDIDOS : URL_PANEL_SEGUIMIENTO,
    motivo: datos.motivo,
  };
}

function textoWhatsappDelAviso(c: ContextoAviso): string {
  return [
    c.motivo ? `⚠️ *${c.motivo}*` : null,
    c.pedido
      ? `🛒 *Nuevo pedido por WhatsApp* ${c.numeroPedido}`
      : '🔔 *Cliente esperando atención*',
    c.nombre ? `${c.nombre} · ${c.contacto}` : c.contacto,
    c.total ? `Pedido: ${c.total}` : 'Pidió hablar con una persona',
    c.ultimoDelCliente
      ? `Último mensaje: "${c.ultimoDelCliente.slice(0, LARGO_ULTIMO_MENSAJE_WHATSAPP)}"`
      : null,
    c.linkWhatsapp ? `Escribile: ${c.linkWhatsapp}` : null,
    `Panel: ${c.urlPanel}`,
  ]
    .filter((l) => l !== null)
    .join('\n');
}

/**
 * Aviso al equipo por WhatsApp cuando el bot deriva una conversación o crea
 * un pedido. Todo sale de los mensajes guardados (el resumen lo armó el
 * código, no el modelo), así que nunca trae datos inventados.
 */
export function armarAvisoDerivacion(datos: DatosAvisoDerivacion): string {
  return textoWhatsappDelAviso(contextoDelAviso(datos));
}
