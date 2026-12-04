import { MS_POR_DIA } from '../common/tiempo';
import type { ProcedenciaAnuncio } from './parseo-webhook';

// El `ref` de un m.me admite hasta 2083 caracteres; para medir basta mucho menos.
const MAX_LARGO_CAMPO = 500;

/** De dónde llegó el cliente: un anuncio o un enlace con `ref`. */
export interface OrigenContacto {
  fuente: string;
  anuncioId: string | null;
  ref: string | null;
  titulo: string | null;
}

export interface FilaOrigenConversacion {
  id: string;
  origen_fuente: string | null;
  origen_anuncio_id: string | null;
  origen_ref: string | null;
  ultimo_origen_fuente: string | null;
  ultimo_anuncio_id: string | null;
  ultimo_ref: string | null;
}

export const COLUMNAS_ORIGEN =
  'id, origen_fuente, origen_anuncio_id, origen_ref, ultimo_origen_fuente, ultimo_anuncio_id, ultimo_ref';

/** La conversación con las fechas de sus toques, para decidir si una venta de caja cuenta. */
export interface FilaOrigenConFechas extends FilaOrigenConversacion {
  origen_capturado_en: string | null;
  ultimo_origen_en: string | null;
}

export const COLUMNAS_ORIGEN_CON_FECHAS = `${COLUMNAS_ORIGEN}, origen_capturado_en, ultimo_origen_en`;

/**
 * Ventana para atribuir una venta de caja al anuncio por el que el cliente
 * escribió al bot: la misma de "7 días después del clic" que usa Meta.
 */
export const DIAS_VENTANA_VENTA_CAJA = 7;

function recortar(valor: string | undefined): string | null {
  const limpio = valor?.trim();
  return limpio ? limpio.slice(0, MAX_LARGO_CAMPO) : null;
}

/**
 * Traduce el `referral` de Meta a un origen guardable. En WhatsApp el
 * `anuncioId` puede venir relleno con el `ctwa_clid` (no es un id de anuncio):
 * en ese caso se descarta. Sin anuncio ni `ref` no hay nada que medir.
 */
export function origenDeProcedencia(
  procedencia: ProcedenciaAnuncio | null,
): OrigenContacto | null {
  if (!procedencia) return null;
  const anuncioId =
    procedencia.anuncioId !== procedencia.ctwaClid
      ? recortar(procedencia.anuncioId)
      : null;
  const ref = recortar(procedencia.ref);
  if (!anuncioId && !ref && !procedencia.esAnuncio) return null;
  return {
    fuente:
      recortar(procedencia.fuente) ??
      (procedencia.esAnuncio ? 'ADS' : 'desconocida'),
    anuncioId,
    ref,
    titulo: recortar(procedencia.tituloAnuncio),
  };
}

/** Primer toque: se escribe solo si la conversación todavía no tiene origen. */
export function payloadPrimerOrigen(
  origen: OrigenContacto,
  ahora: string,
): Record<string, unknown> {
  return {
    origen_fuente: origen.fuente,
    origen_anuncio_id: origen.anuncioId,
    origen_ref: origen.ref,
    origen_titulo: origen.titulo,
    origen_capturado_en: ahora,
  };
}

/** Último toque: se pisa con cada referral nuevo. */
export function payloadUltimoOrigen(
  origen: OrigenContacto,
  ahora: string,
): Record<string, unknown> {
  return {
    ultimo_origen_fuente: origen.fuente,
    ultimo_anuncio_id: origen.anuncioId,
    ultimo_ref: origen.ref,
    ultimo_origen_en: ahora,
  };
}

/**
 * Lo que se copia al pedido: la conversación de la que salió (la necesita la
 * API de conversiones de Messenger e Instagram) y el último toque (como la
 * atribución por último clic de Meta) o, si no lo hay, el primero. Null si la
 * conversación no existe.
 */
export function payloadOrigenPedido(
  fila: FilaOrigenConversacion | null,
): Record<string, unknown> | null {
  if (!fila) return null;
  const usarUltimo = Boolean(fila.ultimo_origen_fuente);
  return {
    conversacion_id: fila.id,
    origen_fuente: usarUltimo ? fila.ultimo_origen_fuente : fila.origen_fuente,
    origen_anuncio_id: usarUltimo
      ? fila.ultimo_anuncio_id
      : fila.origen_anuncio_id,
    origen_ref: usarUltimo ? fila.ultimo_ref : fila.origen_ref,
  };
}

/**
 * Venta que el equipo registró en la caja de un cliente que antes le escribió
 * al bot desde un anuncio (el bot lo derivó, o terminó pidiendo por el número
 * del local): se le copia el anuncio para que cuente en el panel. Solo si el
 * último toque fue hace 7 días o menos y no es posterior a la venta. Null si
 * no hay nada que copiar. No liga la conversación: el bot no debe tomar una
 * venta de caja como un pedido suyo.
 */
export function payloadOrigenVentaCaja(
  fila: FilaOrigenConFechas | null,
  venta: Date,
): Record<string, unknown> | null {
  if (!fila) return null;
  const usarUltimo = Boolean(fila.ultimo_origen_fuente);
  const tocadoEn = usarUltimo
    ? fila.ultimo_origen_en
    : fila.origen_capturado_en;
  if (!tocadoEn) return null;
  const transcurrido = venta.getTime() - new Date(tocadoEn).getTime();
  if (transcurrido < 0 || transcurrido > DIAS_VENTANA_VENTA_CAJA * MS_POR_DIA) {
    return null;
  }
  const origen = payloadOrigenPedido(fila);
  if (!origen?.origen_anuncio_id && !origen?.origen_ref) return null;
  return {
    origen_fuente: origen.origen_fuente,
    origen_anuncio_id: origen.origen_anuncio_id,
    origen_ref: origen.origen_ref,
  };
}
