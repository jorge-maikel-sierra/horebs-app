import { TIEMPO_ENTREGA_APROX } from '../common/contacto';
import { franjasEntrega } from '../common/horario';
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
  horaEscrita,
  modalidadDe,
  TEXTO_NOMBRE_NO_ENTENDIDO,
  TEXTO_PEDIR_NOMBRE,
  type EntradaCheckout,
} from './checkout-whatsapp';
import type { CheckoutWhatsapp } from './conversaciones.tipos';
import { leerDatosJuntos, telefonoEnTexto } from './datos-juntos';
import { intencionWhatsapp } from './intenciones-whatsapp';
import { TEXTO_PAGO_ANOTADO } from './textos-whatsapp';

/**
 * Qué hacer con la respuesta del cliente a un paso del checkout: dejarla pasar,
 * seguir al paso siguiente (con un aviso opcional) o contestarle algo.
 */
export type ResultadoPaso =
  | { tipo: 'ignorar' }
  | { tipo: 'avanzar'; aviso?: string; telefonoNuevo?: string }
  | { tipo: 'responder'; texto: string; guardar?: boolean };

const TEXTO_TELEFONO_INVALIDO =
  'Porfa escribe un número de teléfono de 10 dígitos (ej. 315 786 1208) para poder contactarte por el pedido 📱';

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
  ahora: Date = new Date(),
): ResultadoPaso {
  const hora = horaDe(entrada);
  if (hora) {
    checkout.entrega = hora;
    return AVANZAR;
  }
  const escrita = entrada.tipo === 'texto' ? horaEscrita(entrada.texto) : null;
  if (!escrita) return IGNORAR;
  const franjas = franjasEntrega(ahora);
  if (franjas.some((f) => f.id === escrita)) {
    checkout.entrega = escrita;
    return AVANZAR;
  }
  // Esa hora ya no alcanza (hay 45 min de preparación) o no es una franja de 30 min.
  const cercana = franjas.find((f) => f.id !== 'ya' && f.id > escrita);
  return {
    tipo: 'responder',
    texto: textoHoraNoDisponible(cercana?.titulo ?? null),
  };
}

function textoHoraNoDisponible(cercana: string | null): string {
  const opcion = cercana
    ? `La más cercana es *${cercana}*: escríbela o elige otra de la lista`
    : 'Elige otra de la lista';
  return `Esa hora no la alcanzo a preparar 🙏 ${opcion}, o dime "lo antes posible" y sale en ${TIEMPO_ENTREGA_APROX} aprox.`;
}

export function pasoTelefono(
  checkout: CheckoutWhatsapp,
  entrada: EntradaCheckout,
): ResultadoPaso {
  if (entrada.tipo !== 'texto') return IGNORAR;
  const telefono = telefonoEnTexto(entrada.texto);
  if (!telefono) {
    return esPregunta(entrada.texto)
      ? IGNORAR
      : { tipo: 'responder', texto: TEXTO_TELEFONO_INVALIDO };
  }
  checkout.telefono = telefono;
  return { tipo: 'avanzar', telefonoNuevo: telefono };
}

// "Edificio torrenova" y luego "Calle 13 # 11a-21" (11 dic 2026): la calle se
// tomó por un nombre mal escrito y el pedido salió sin ella.
const CALLE_ESCRITA = /\d/;
const VIA =
  /\b(calle|cl|carrera|cra|cr|kr|diagonal|transversal|avenida|av)\b|#/i;

function completaLaDireccion(
  checkout: CheckoutWhatsapp,
  texto: string,
): boolean {
  if (!checkout.direccion || checkout.modalidad !== 'domicilio') return false;
  if (!CALLE_ESCRITA.test(texto) || !VIA.test(texto)) return false;
  checkout.direccion = `${checkout.direccion}, ${texto.trim()}`;
  return true;
}

/** Nombre, teléfono y pago en un solo mensaje: se toma cada dato en su lugar. */
function pasoNombreJunto(
  checkout: CheckoutWhatsapp,
  texto: string,
): ResultadoPaso | null {
  const datos = leerDatosJuntos(texto);
  if (!datos.nombre || !aplicarNombreYApellido(checkout, datos.nombre)) {
    return null;
  }
  if (datos.telefono) checkout.telefono = datos.telefono;
  if (datos.extra) {
    checkout.nota = [checkout.nota, datos.extra].filter(Boolean).join(' · ');
  }
  if (!checkout.apellido) {
    return {
      tipo: 'responder',
      texto: `Gracias, ${checkout.nombre}. ¿Y tu apellido?`,
      guardar: true,
    };
  }
  return datos.telefono
    ? { tipo: 'avanzar', telefonoNuevo: datos.telefono }
    : AVANZAR;
}

export function pasoNombre(
  checkout: CheckoutWhatsapp,
  entrada: EntradaCheckout,
): ResultadoPaso {
  if (entrada.tipo !== 'texto') return IGNORAR;
  if (entrada.texto.includes('\n')) {
    const junto = pasoNombreJunto(checkout, entrada.texto);
    if (junto) return junto;
  }
  const texto = sinMetodoDePago(entrada.texto);
  // "Hola" o "¿cuánto se demora?" no son un nombre: los contesta el bot.
  if (esPregunta(texto)) return IGNORAR;
  if (!esNombrePlausible(texto)) {
    if (completaLaDireccion(checkout, texto)) {
      return {
        tipo: 'responder',
        texto: `Anoté la dirección: ${checkout.direccion}.\n\n${TEXTO_PEDIR_NOMBRE}`,
        guardar: true,
      };
    }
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

/** Un reclamo no alimenta ningún paso: lo atiende una persona. */
export function esReclamo(entrada: EntradaCheckout): boolean {
  return (
    entrada.tipo === 'texto' && intencionWhatsapp(entrada.texto) === 'urgencia'
  );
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
