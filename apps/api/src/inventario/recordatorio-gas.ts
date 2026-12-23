import type { AvisoPush } from '../push/push.tipos';

/** Nombre del insumo en Inventario: lo crea la compra de bombonas. */
export const INSUMO_BOMBONA_GAS = 'Bombona de gas';

const RUTA_INVENTARIO = '/admin/inventario';

function textoBombonas(cantidad: number): string {
  return cantidad === 1 ? '1 bombona' : `${cantidad} bombonas`;
}

/**
 * El recordatorio de cada 7 días: la bombona dura una semana, así que toca
 * cambiarla y dejar siempre una de reserva (decisión del dueño, 15 dic 2026).
 */
export function armarRecordatorioGas(existencias: number): {
  push: AvisoPush;
  asunto: string;
  texto: string;
  html: string;
} {
  const sinReserva = existencias <= 1;
  const estado = sinReserva
    ? `En Inventario quedan ${textoBombonas(existencias)}: pide otra YA, no hay reserva.`
    : `En Inventario hay ${textoBombonas(existencias)}: una en uso y ${textoBombonas(existencias - 1)} de reserva.`;
  const texto = `Ya pasó una semana: cambia la bombona de gas y resta la vacía en Inventario. ${estado}`;
  return {
    push: {
      titulo: 'Gas: toca revisar la bombona',
      cuerpo: texto,
      etiqueta: 'recordatorio-gas',
      url: RUTA_INVENTARIO,
    },
    asunto: 'Recordatorio: cambiar la bombona de gas',
    texto,
    html: `<p>${texto}</p>`,
  };
}
