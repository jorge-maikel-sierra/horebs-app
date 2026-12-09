/**
 * Estados de entrega que Meta manda en el webhook de WhatsApp (`statuses`)
 * para cada mensaje saliente. Sirven para saber si una plantilla llegó, se
 * leyó o falló (por ejemplo, porque el número ya no tiene WhatsApp).
 */

/** Meta: "Message undeliverable" — el número no tiene WhatsApp o no lo puede recibir. */
export const CODIGO_NO_ENTREGABLE = 131026;
const MS_POR_SEGUNDO = 1000;
const LARGO_DETALLE = 300;

export interface EstadoWebhook {
  id?: string;
  status?: string;
  timestamp?: string;
  errors?: {
    code?: number;
    title?: string;
    message?: string;
    error_data?: { details?: string };
  }[];
}

export interface PayloadEntregasWhatsapp {
  entry?: { changes?: { value?: { statuses?: EstadoWebhook[] } }[] }[];
}

export interface EntregaWhatsapp {
  mensajeId: string;
  estado: 'entregado' | 'leido' | 'fallido';
  fecha: Date;
  codigo: number | null;
  detalle: string | null;
}

const ESTADOS = new Map<string, EntregaWhatsapp['estado']>([
  ['delivered', 'entregado'],
  ['read', 'leido'],
  ['failed', 'fallido'],
]);

type ErrorWebhook = NonNullable<EstadoWebhook['errors']>[number];

function detalleDe(error: ErrorWebhook | undefined): string | null {
  const detalle =
    error?.error_data?.details ?? error?.message ?? error?.title ?? null;
  return detalle ? detalle.slice(0, LARGO_DETALLE) : null;
}

function fechaDe(timestamp: string | undefined): Date {
  const segundos = Number(timestamp);
  return Number.isFinite(segundos)
    ? new Date(segundos * MS_POR_SEGUNDO)
    : new Date();
}

function entregaDe(estado: EstadoWebhook): EntregaWhatsapp | null {
  const tipo = ESTADOS.get(estado.status ?? '');
  if (!estado.id || !tipo) return null;
  const error = estado.errors?.[0];
  return {
    mensajeId: estado.id,
    estado: tipo,
    fecha: fechaDe(estado.timestamp),
    codigo: typeof error?.code === 'number' ? error.code : null,
    detalle: detalleDe(error),
  };
}

/** Solo entregado, leído y fallido: "sent" no dice nada nuevo. */
export function parsearEntregasWhatsapp(
  payload: PayloadEntregasWhatsapp,
): EntregaWhatsapp[] {
  return (payload?.entry ?? [])
    .flatMap((e) => e?.changes ?? [])
    .flatMap((c) => c?.value?.statuses ?? [])
    .flatMap((s) => entregaDe(s) ?? []);
}

/**
 * Columnas de envios_plantilla que cambia cada estado. Cada una se escribe
 * solo si está vacía: Meta puede mandar los estados desordenados.
 */
export function columnasDeEntrega(entrega: EntregaWhatsapp): {
  columna: string;
  valores: Record<string, unknown>;
} {
  const fecha = entrega.fecha.toISOString();
  if (entrega.estado === 'entregado') {
    return { columna: 'entregado_en', valores: { entregado_en: fecha } };
  }
  if (entrega.estado === 'leido') {
    return { columna: 'leido_en', valores: { leido_en: fecha } };
  }
  return {
    columna: 'fallo_codigo',
    valores: {
      fallo_codigo: entrega.codigo ?? 0,
      fallo_detalle: entrega.detalle,
    },
  };
}
