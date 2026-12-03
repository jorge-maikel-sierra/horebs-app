/** Lógica pura de los avisos del chat: qué es nuevo y cómo se anuncia. */

export type MensajeReciente = {
  id: string;
  conversacion_id: string;
  direccion: 'entrante' | 'saliente_bot' | 'saliente_humano';
  texto: string;
  created_at: string;
  canal: 'whatsapp' | 'messenger' | 'instagram';
  estado: 'bot' | 'derivado';
  telefono: string | null;
};

export type AvisoChat = {
  sonido: 'entrante' | 'bot' | 'derivado';
  /** Solo los mensajes de clientes merecen notificación del sistema. */
  notificacion: { titulo: string; cuerpo: string; conversacionId: string } | null;
};

export type MemoriaChat = { vistos: Set<string>; desde: number };

const NOMBRE_CANAL = { whatsapp: 'WhatsApp', messenger: 'Messenger', instagram: 'Instagram' };

/** La primera lectura no suena: lo que ya estaba antes de abrir el panel no es nuevo. */
export function memoriaInicial(mensajes: MensajeReciente[]): MemoriaChat {
  return {
    vistos: new Set(mensajes.map((m) => m.id)),
    desde: Math.max(0, ...mensajes.map((m) => Date.parse(m.created_at))),
  };
}

export function mensajesNuevos(memoria: MemoriaChat, mensajes: MensajeReciente[]): MensajeReciente[] {
  const nuevos = mensajes.filter(
    (m) => !memoria.vistos.has(m.id) && Date.parse(m.created_at) >= memoria.desde,
  );
  nuevos.forEach((m) => memoria.vistos.add(m.id));
  return nuevos;
}

function notificacionDe(mensaje: MensajeReciente, total: number) {
  const canal = NOMBRE_CANAL[mensaje.canal];
  const quien = mensaje.telefono ? `+${mensaje.telefono}` : `Cliente de ${canal}`;
  const titulo =
    mensaje.estado === 'derivado' ? `Atender: ${quien} (${canal})` : `${quien} · ${canal}`;
  const cuerpo = total > 1 ? `${mensaje.texto} (+${total - 1} más)` : mensaje.texto;
  return { titulo, cuerpo, conversacionId: mensaje.conversacion_id };
}

/** Un solo aviso por ronda, aunque entren varios: manda el más urgente. */
export function avisoDe(nuevos: MensajeReciente[]): AvisoChat | null {
  // La lista llega del más reciente al más viejo.
  const deClientes = nuevos.filter((m) => m.direccion === 'entrante');
  const urgente = deClientes.find((m) => m.estado === 'derivado');
  const principal = urgente ?? deClientes[0];
  if (principal) {
    return {
      sonido: urgente ? 'derivado' : 'entrante',
      notificacion: notificacionDe(principal, deClientes.length),
    };
  }
  return nuevos.some((m) => m.direccion === 'saliente_bot')
    ? { sonido: 'bot', notificacion: null }
    : null;
}
