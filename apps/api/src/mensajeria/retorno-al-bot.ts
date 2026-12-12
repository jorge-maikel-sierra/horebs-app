import { MS_POR_HORA, MS_POR_MINUTO } from '../common/tiempo';

/**
 * El 3 dic 2026 el equipo devolvía el chat al bot segundos después de cada
 * respuesta (unas 20 veces) y el bot les habló encima a los clientes. Ahora
 * el chat que atiende una persona vuelve solo al bot cuando lleva un rato sin
 * mensajes, sin que nadie toque "Devolver al bot".
 */
export const MINUTOS_SIN_MENSAJES_RETORNO = 30;
// Una respuesta del equipo de hace horas no es una atención en curso.
const HORAS_MAX_RESPUESTA_EQUIPO = 6;

export interface MensajeRetorno {
  direccion: string;
  created_at: string;
}

/**
 * true si una persona del equipo atendió el chat hace poco y ya pasaron 30
 * minutos sin mensajes. `mensajes` va del más nuevo al más viejo.
 */
export function tocaVolverAlBot(
  mensajes: MensajeRetorno[],
  ahora: Date,
): boolean {
  const [ultimo] = mensajes;
  if (!ultimo) return false;
  const quieto =
    ahora.getTime() - Date.parse(ultimo.created_at) >=
    MINUTOS_SIN_MENSAJES_RETORNO * MS_POR_MINUTO;
  const desde = ahora.getTime() - HORAS_MAX_RESPUESTA_EQUIPO * MS_POR_HORA;
  return (
    quieto &&
    mensajes.some(
      (m) =>
        m.direccion === 'saliente_humano' && Date.parse(m.created_at) >= desde,
    )
  );
}

export const MINUTOS_SILENCIO_TRAS_EQUIPO = 10;

/**
 * El equipo le escribió al cliente hace menos de 10 minutos: el bot no habla
 * encima aunque el chat siga en `bot` (alguien lo devolvió desde el panel). El
 * 10 y 11 dic 2026 el bot mandó menú y precios mientras una persona agendaba
 * el pedido, y una clienta canceló.
 */
export function equipoAtendiendoAhora(
  mensajes: MensajeRetorno[],
  ahora: Date,
): boolean {
  const desde = ahora.getTime() - MINUTOS_SILENCIO_TRAS_EQUIPO * MS_POR_MINUTO;
  return mensajes.some(
    (m) =>
      m.direccion === 'saliente_humano' && Date.parse(m.created_at) >= desde,
  );
}
