import { MS_POR_HORA } from '../common/tiempo';

const HORAS_CHAT_ACTIVO = 2;

/**
 * El 11 dic 2026 una clienta pidió hablar con una persona y 13 minutos después
 * le llegó la plantilla "viernes cena": con un chat en curso no se manda nada.
 */
export function enChatActivo(
  estado: { ultimaInteraccion: Date | null },
  ahora: Date,
): boolean {
  const ultima = estado.ultimaInteraccion?.getTime();
  return (
    ultima !== undefined &&
    ahora.getTime() - ultima < HORAS_CHAT_ACTIVO * MS_POR_HORA
  );
}
