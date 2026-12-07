/** Fechas en hora de Bogotá para las reglas de envío de mensajes. */

export const MS_DIA = 86_400_000;
const ZONA = 'America/Bogota';

/** Fecha local de Bogotá como 'YYYY-MM-DD'. */
export function diaLocal(fecha: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(fecha);
}

export function horaLocal(fecha: Date): number {
  return Number(
    new Intl.DateTimeFormat('en-US', {
      timeZone: ZONA,
      hour: '2-digit',
      hourCycle: 'h23',
    }).format(fecha),
  );
}

/** Días calendario entre dos fechas 'YYYY-MM-DD'. */
export function diasEntre(desde: string, hasta: string): number {
  const ms =
    Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`);
  return Math.round(ms / MS_DIA);
}

const VIERNES = 5;

/** `dia` en formato YYYY-MM-DD (día local de Bogotá). */
export function esViernes(dia: string): boolean {
  return new Date(`${dia}T12:00:00Z`).getUTCDay() === VIERNES;
}
