import { diaLocal } from './fechas-bogota';

const PATRON_DICIEMBRE = /^\d{4}-12-/;

export function primerNombre(nombre: string | null): string {
  const primero = (nombre ?? '').trim().split(/\s+/)[0] ?? '';
  if (!primero || /\d/.test(primero)) return 'amigo';
  return primero.charAt(0).toUpperCase() + primero.slice(1).toLowerCase();
}

/** Frase del mes por defecto: en diciembre, el Combo Personal. */
export function motivoPorDefecto(ahora: Date): string {
  return PATRON_DICIEMBRE.test(diaLocal(ahora))
    ? 'En diciembre tenemos el Combo Personal: pizza personal de jamón y queso, bebida y domicilio por $21.900.'
    : 'Tu pizza favorita sale del horno en minutos.';
}
