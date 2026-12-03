import {
  cambioDeModalidad,
  sinMetodoDePago,
  soloDicePago,
} from './checkout-capturas';
import {
  aplicarNombreYApellido,
  esNombrePlausible,
  esPregunta,
  horaDe,
  modalidadDe,
  TEXTO_NOMBRE_NO_ENTENDIDO,
  type EntradaCheckout,
} from './checkout-whatsapp';
import type { CheckoutWhatsapp } from './conversaciones.tipos';
import { TEXTO_PAGO_ANOTADO } from './textos-whatsapp';

/**
 * Qué hacer con la respuesta del cliente a un paso del checkout: dejarla pasar,
 * seguir al paso siguiente (con un aviso opcional) o contestarle algo.
 */
export type ResultadoPaso =
  | { tipo: 'ignorar' }
  | { tipo: 'avanzar'; aviso?: string }
  | { tipo: 'responder'; texto: string; guardar?: boolean };

const IGNORAR: ResultadoPaso = { tipo: 'ignorar' };
const AVANZAR: ResultadoPaso = { tipo: 'avanzar' };

export function pasoModalidad(
  checkout: CheckoutWhatsapp,
  entrada: EntradaCheckout,
): ResultadoPaso {
  const modalidad = modalidadDe(entrada);
  if (!modalidad) return IGNORAR;
  checkout.modalidad = modalidad;
  return AVANZAR;
}

export function pasoHora(
  checkout: CheckoutWhatsapp,
  entrada: EntradaCheckout,
): ResultadoPaso {
  const hora = horaDe(entrada);
  if (!hora) return IGNORAR;
  checkout.entrega = hora;
  return AVANZAR;
}

export function pasoNombre(
  checkout: CheckoutWhatsapp,
  entrada: EntradaCheckout,
): ResultadoPaso {
  if (entrada.tipo !== 'texto') return IGNORAR;
  const texto = sinMetodoDePago(entrada.texto);
  if (!esNombrePlausible(texto)) {
    return esPregunta(entrada.texto)
      ? IGNORAR
      : { tipo: 'responder', texto: TEXTO_NOMBRE_NO_ENTENDIDO };
  }
  if (!aplicarNombreYApellido(checkout, texto)) return IGNORAR;
  if (checkout.apellido) return AVANZAR;
  return {
    tipo: 'responder',
    texto: `Gracias, ${checkout.nombre}. ¿Y tu apellido?`,
    guardar: true,
  };
}

/** Cambiar la modalidad o decir cómo paga antes de que se lo pregunten. */
export function fueraDeTurno(
  checkout: CheckoutWhatsapp,
  entrada: EntradaCheckout,
): ResultadoPaso {
  if (checkout.paso === 'adicionales' || checkout.paso === 'modalidad') {
    return IGNORAR;
  }
  const modalidad = cambioDeModalidad(entrada);
  if (modalidad) {
    checkout.modalidad = modalidad;
    return AVANZAR;
  }
  if (checkout.paso === 'pago' || !soloDicePago(entrada)) return IGNORAR;
  return { tipo: 'avanzar', aviso: TEXTO_PAGO_ANOTADO };
}
