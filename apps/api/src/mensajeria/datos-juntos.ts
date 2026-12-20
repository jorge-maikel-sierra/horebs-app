import { sinMetodoDePago } from './checkout-capturas';
import { esNombrePlausible, validarTelefonoCO } from './checkout-whatsapp';

// "Mayelis Pacheco / 3158348444 / Soy la guarda, yo la recibo / Efectivo"
// (19 dic 2026): el cliente manda nombre, teléfono y pago en un solo mensaje y
// el bot pedía de nuevo cada dato, o en Messenger entró en bucle.
const TELEFONO_EN_TEXTO = /\b3\d{2}[\s.-]?\d{3}[\s.-]?\d{4}\b/;

/** El celular colombiano que trae el texto, solo o dentro de otras palabras. */
export function telefonoEnTexto(texto: string): string | null {
  const completo = validarTelefonoCO(texto);
  if (completo) return completo;
  const m = TELEFONO_EN_TEXTO.exec(texto);
  return m ? m[0].replace(/\D/g, '') : null;
}

export interface DatosJuntos {
  nombre: string | null;
  telefono: string | null;
  /** Lo demás que dijo (referencia, "cambio para 40"): va a la nota del pedido. */
  extra: string | null;
}

function soloLetras(texto: string): string {
  return texto.replace(/[^\p{L}]/gu, '');
}

/** Separa un mensaje de varias líneas en nombre, teléfono y el resto. */
export function leerDatosJuntos(texto: string): DatosJuntos {
  const lineas = texto
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  const telefono = telefonoEnTexto(texto);
  const esNombre = (l: string): boolean =>
    !/\d/.test(l) &&
    soloLetras(sinMetodoDePago(l)) !== '' &&
    esNombrePlausible(l);
  const nombre = lineas.find(esNombre) ?? null;
  const resto = lineas.filter(
    (l) =>
      l !== nombre &&
      !(telefono && telefonoEnTexto(l) === telefono && soloLetras(l) === '') &&
      soloLetras(sinMetodoDePago(l)) !== '',
  );
  return {
    nombre: nombre ? sinMetodoDePago(nombre) : null,
    telefono,
    extra: resto.length > 0 ? resto.join(' · ') : null,
  };
}
