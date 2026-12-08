import type { ModalidadPedido } from './conversaciones.tipos';
import { SIN_TOTAL_INVENTADO } from './gemini-prompt';

const MODALIDADES: ModalidadPedido[] = ['domicilio', 'retiro', 'local'];
// Mismo tope que el carrito del catálogo en parseo-webhook.ts.
const MAX_CANTIDAD_ITEM = 20;

export interface DatosClientePedido {
  modalidad: ModalidadPedido;
  direccion?: string;
  nombre: string;
  apellido: string;
}

export type ValidacionDatos =
  { ok: true; datos: DatosClientePedido } | { ok: false; texto: string };

/** Un argumento del modelo como texto; lo que no sea texto ni número cuenta como vacío. */
export function textoDe(valor: unknown): string {
  return typeof valor === 'string' || typeof valor === 'number'
    ? String(valor)
    : '';
}

/** Los productos pedidos por escrito en los argumentos de `calcular_pedido`. */
export function itemsEscritosDe(
  argumentos: Record<string, unknown>,
): Record<string, unknown>[] {
  return Array.isArray(argumentos.items)
    ? (argumentos.items as Record<string, unknown>[])
    : [];
}

/** Cantidad entera acotada a 1–20; lo que no se entiende cuenta como 1. */
export function cantidadDe(item: Record<string, unknown>): number {
  const cruda = Math.round(Number(item.cantidad ?? 1)) || 1;
  return Math.min(Math.max(cruda, 1), MAX_CANTIDAD_ITEM);
}

// El 21 nov 2026 el modelo mandó "[No proporcionado]" y "[Cliente no dio
// apellido]" como nombre, y el 27 nov "No especificado" como nombre y como
// dirección: el pedido salió a cocina sin dirección.
const RELLENO_COMUN =
  /\b(no (proporcionad|dio|dado|indic|sabe|tiene|especific|registr|aplica)|sin especificar|especificad|pendiente|desconocid|por (confirmar|definir)|ningun[oa]?|n\/a|null|undefined)/i;
// El 6 dic 2026 un pedido quedó a nombre de "el nombre el apellido": el
// modelo llenó la herramienta con la etiqueta en vez del dato.
const RELLENO_NOMBRE = /[[\]{}<>()]|\b(nombres?|apellidos?|cliente)\b/i;
// Una dirección real puede traer paréntesis ("(frente a la tienda)"): solo
// cuenta como relleno si toda ella va entre corchetes.
const RELLENO_DIRECCION = /^\s*[[{<].*[\]}>]\s*$|\bsin direcci/i;
const MIN_LETRAS_NOMBRE = 2;
const MIN_LETRAS_DIRECCION = 3;
// "Cl 4 9 99" (7 dic 2026) solo trae dos letras, pero la abreviatura y los
// números la hacen una dirección: se rechazaba y el bot ofrecía la misma en bucle.
const ABREVIATURA_CON_NUMERO =
  /^\s*(cl|cll|kr|kra|cr|cra|dg|tv|av|mz)\.?\s*\d/i;

const letrasDe = (texto: string): number => texto.match(/\p{L}/gu)?.length ?? 0;

/** Un nombre o apellido que escribió el cliente, no un relleno del modelo. */
export function esNombreReal(texto: string): boolean {
  return (
    letrasDe(texto) >= MIN_LETRAS_NOMBRE &&
    !RELLENO_COMUN.test(texto) &&
    !RELLENO_NOMBRE.test(texto)
  );
}

/** Una dirección que escribió el cliente, no un relleno del modelo. */
export function esDireccionReal(texto: string | undefined): boolean {
  const t = (texto ?? '').trim();
  return (
    (letrasDe(t) >= MIN_LETRAS_DIRECCION || ABREVIATURA_CON_NUMERO.test(t)) &&
    !RELLENO_COMUN.test(t) &&
    !RELLENO_DIRECCION.test(t)
  );
}

/** Lo que no es un nombre real cuenta como vacío. */
function nombreDe(valor: unknown): string {
  const texto = textoDe(valor).trim();
  return esNombreReal(texto) ? texto : '';
}

/**
 * Guardrail real, no solo la instrucción del prompt — si Gemini intenta
 * calcular sin nombre completo, sin modalidad válida o sin dirección en un
 * domicilio, `calcular_pedido` se niega y lo manda a preguntar, en vez de
 * confiar en que el modelo siempre respete el "required" del schema.
 */
export function validarDatosCliente(
  argumentos: Record<string, unknown>,
): ValidacionDatos {
  const nombre = nombreDe(argumentos.nombre);
  const apellido = nombreDe(argumentos.apellido);
  const modalidad = textoDe(argumentos.modalidad).toLowerCase();
  const escrita = textoDe(argumentos.direccion).trim();
  const direccion = esDireccionReal(escrita) ? escrita : '';

  const falta = datoFaltante({ nombre, apellido, modalidad, direccion });
  if (falta) return { ok: false, texto: falta };
  return {
    ok: true,
    datos: {
      modalidad: modalidad as ModalidadPedido,
      direccion: direccion || undefined,
      nombre,
      apellido,
    },
  };
}

/** El mensaje para el modelo si falta algún dato del cliente, en el orden en que se pregunta. */
function datoFaltante(d: {
  nombre: string;
  apellido: string;
  modalidad: string;
  direccion: string;
}): string | null {
  if (!d.nombre || !d.apellido) {
    return 'Todavía falta el nombre completo (nombre y apellido) de quien hace el pedido — preguntáselo al cliente antes de calcular el total. Nunca lo rellenes con textos como "[No proporcionado]": manda solo lo que el cliente escribió.';
  }
  if (!MODALIDADES.includes(d.modalidad as ModalidadPedido)) {
    return `Falta la modalidad: preguntale al cliente si es para domicilio, para retirar o para comer en el local. ${SIN_TOTAL_INVENTADO}`;
  }
  if (d.modalidad === 'domicilio' && !d.direccion) {
    return `Falta la dirección de entrega: preguntásela al cliente. ${SIN_TOTAL_INVENTADO}`;
  }
  return null;
}
