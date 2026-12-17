/**
 * Piezas compartidas del panel. Mismos tokens que la tienda, más compactas:
 * aquí se trabaja horas seguidas con listas largas.
 */
const CAMPO_BASE =
  'block min-h-11 w-full min-w-0 rounded-control bg-superficie px-3.5 py-2 text-base text-tinta ring-inset placeholder:text-tinta-2 sm:text-apoyo';

/** Campo sin margen propio: para filas y filtros. */
export const CAMPO = `${CAMPO_BASE} ring-1 ring-linea-control`;

export function claseCampo(invalido: boolean) {
  return `mt-1.5 ${CAMPO_BASE} ${invalido ? 'ring-2 ring-peligro' : 'ring-1 ring-linea-control'}`;
}

export const ETIQUETA = 'mb-1.5 block text-nota text-tinta';

const BOTON =
  'presionable inline-flex min-h-11 items-center justify-center gap-2 rounded-control px-4 text-center text-apoyo font-semibold disabled:cursor-not-allowed disabled:opacity-60';

/** La acción de la pantalla: una sola en rojo. */
export const BOTON_PRINCIPAL = `${BOTON} bg-accion text-sobre-accion active:bg-accion-presionada`;
/** Pasar algo al siguiente estado: se repite en cada tarjeta, por eso no va en rojo. */
export const BOTON_AVANZAR = `${BOTON} bg-tinta text-superficie`;
export const BOTON_COBRAR = `${BOTON} bg-marca-sol text-sobre-sol`;
export const BOTON_SECUNDARIO = `${BOTON} bg-relleno text-tinta`;
export const BOTON_PELIGRO = `${BOTON} bg-peligro-suave text-peligro`;
export const BOTON_TEXTO =
  'presionable inline-flex min-h-11 items-center gap-1.5 rounded-control px-3 text-apoyo font-semibold text-acento-tinta disabled:opacity-60';
export const BOTON_REDONDO =
  'presionable grid size-11 shrink-0 place-items-center rounded-full text-tinta-2 hover:bg-relleno disabled:opacity-40';

export const TARJETA = 'rounded-tarjeta bg-superficie p-4 sm:p-5';
/** Lista en una sola tarjeta, con filas separadas por una línea. */
export const LISTA = 'divide-y divide-linea overflow-hidden rounded-tarjeta bg-superficie';
/** Margen de toda página del panel. */
export const PAGINA = 'w-full min-w-0 flex-1 p-4 sm:p-6 lg:p-8';
