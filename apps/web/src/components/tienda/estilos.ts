/** Clases compartidas por botones, enlaces con forma de botón y opciones de la tienda. */
const BOTON =
  'presionable inline-flex min-h-[50px] items-center justify-center gap-2 rounded-control px-5 py-3 text-center text-titular disabled:cursor-not-allowed';

/** La acción de la pantalla: una sola en rojo. */
export const BOTON_PRINCIPAL = `${BOTON} bg-accion text-sobre-accion active:bg-accion-presionada disabled:opacity-60`;
export const BOTON_SECUNDARIO = `${BOTON} bg-relleno text-tinta disabled:opacity-60`;
export const BOTON_TEXTO =
  'presionable inline-flex min-h-11 items-center gap-1 rounded-control px-3 text-apoyo font-semibold text-acento-tinta disabled:opacity-60';
export const BOTON_REDONDO =
  'presionable relative grid size-11 shrink-0 place-items-center rounded-full';
export const ENLACE = 'text-acento-tinta underline underline-offset-3';

export const TARJETA = 'rounded-tarjeta bg-superficie';

/** Radio nativo invisible que cubre toda la opción: el navegador pone flechas, foco y lectura. */
export const OPCION =
  'presionable group relative cursor-pointer rounded-control bg-superficie ring-1 ring-linea-control ring-inset has-checked:bg-acento-suave has-checked:ring-2 has-checked:ring-acento-tinta has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-foco';
export const RADIO_NATIVO = 'absolute inset-0 m-0 size-full cursor-pointer opacity-0';
export const MARCA_OPCION =
  'grid size-6 shrink-0 place-items-center rounded-full text-transparent ring-1 ring-linea-control ring-inset group-has-checked:bg-accion group-has-checked:text-sobre-accion group-has-checked:ring-0';
