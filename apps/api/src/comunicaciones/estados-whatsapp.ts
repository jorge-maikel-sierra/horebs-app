import type { PayloadEntregasWhatsapp } from '../mensajeria/entregas-whatsapp';

const MS_POR_SEGUNDO = 1000;
const LARGO_DETALLE = 300;

export type EstadoComunicacion = 'enviado' | 'entregado' | 'leido' | 'fallido';

export interface EstadoMensajeWhatsapp {
  idExterno: string;
  telefono: string | null;
  estado: EstadoComunicacion;
  fecha: Date;
  falloCodigo: number | null;
  falloDetalle: string | null;
  categoria: string | null;
  facturable: boolean | null;
}

interface EstadoCrudo {
  id?: string;
  status?: string;
  timestamp?: string;
  recipient_id?: string;
  pricing?: { billable?: boolean; category?: string };
  errors?: {
    code?: number;
    title?: string;
    message?: string;
    error_data?: { details?: string };
  }[];
}

const ESTADOS = new Map<string, EstadoComunicacion>([
  ['sent', 'enviado'],
  ['delivered', 'entregado'],
  ['read', 'leido'],
  ['failed', 'fallido'],
]);

function fechaDe(timestamp: string | undefined): Date {
  const segundos = Number(timestamp);
  return Number.isFinite(segundos) && segundos > 0
    ? new Date(segundos * MS_POR_SEGUNDO)
    : new Date();
}

function detalleDe(error: EstadoCrudo['errors']): string | null {
  const primero = error?.[0];
  const detalle =
    primero?.error_data?.details ?? primero?.message ?? primero?.title;
  return detalle ? detalle.slice(0, LARGO_DETALLE) : null;
}

function numeroDe(valor: unknown): number | null {
  return typeof valor === 'number' ? valor : null;
}

function booleanoDe(valor: unknown): boolean | null {
  return typeof valor === 'boolean' ? valor : null;
}

function estadoDe(crudo: EstadoCrudo): EstadoMensajeWhatsapp | null {
  const estado = ESTADOS.get(crudo.status ?? '');
  if (!crudo.id || !estado) return null;
  return {
    idExterno: crudo.id,
    telefono: crudo.recipient_id ?? null,
    estado,
    fecha: fechaDe(crudo.timestamp),
    falloCodigo: numeroDe(crudo.errors?.[0]?.code),
    falloDetalle: detalleDe(crudo.errors),
    categoria: crudo.pricing?.category ?? null,
    facturable: booleanoDe(crudo.pricing?.billable),
  };
}

/** Los cuatro estados que manda Meta (enviado, entregado, leído, fallido) de cada mensaje saliente. */
export function parsearEstadosWhatsapp(
  payload: PayloadEntregasWhatsapp,
): EstadoMensajeWhatsapp[] {
  const crudos = (payload?.entry ?? [])
    .flatMap((e) => e?.changes ?? [])
    .flatMap((c) => c?.value?.statuses ?? []) as EstadoCrudo[];
  return crudos.flatMap((c) => estadoDe(c) ?? []);
}
