import { MS_POR_DIA } from '../common/tiempo';
import type { TipoMedia } from './parseo-webhook';

/** Bucket privado de Supabase Storage (migración 2026-12-02). */
export const BUCKET_CHAT = 'chat-media';
/** Pasado este tiempo el archivo se borra; el texto del mensaje se queda. */
export const DIAS_RETENCION_MEDIA = 90;
export const SEGUNDOS_URL_MEDIA = 3600;

const BYTES_POR_KB = 1024;
const BYTES_POR_MB = BYTES_POR_KB * BYTES_POR_KB;
const MAX_MB = 10;
/** Meta deja mandar videos de hasta 16 MB por WhatsApp. */
const MAX_MB_VIDEO = 16;
const MIME_GENERICO = 'application/octet-stream';

const EXTENSIONES = new Map([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
  ['image/gif', 'gif'],
  ['audio/ogg', 'ogg'],
  ['audio/mpeg', 'mp3'],
  ['audio/mp4', 'm4a'],
  ['audio/aac', 'aac'],
  ['audio/amr', 'amr'],
  ['video/mp4', 'mp4'],
  ['video/3gpp', '3gp'],
  ['application/pdf', 'pdf'],
]);

export function maxBytesMedia(tipo: TipoMedia): number {
  return (tipo === 'video' ? MAX_MB_VIDEO : MAX_MB) * BYTES_POR_MB;
}

/**
 * "audio/ogg; codecs=opus" → "audio/ogg". Lo que no está en la lista se
 * guarda como binario genérico: el cliente no decide con qué tipo se sirve
 * (un HTML se abriría como página).
 */
export function mimeSeguro(mime: string): string {
  const base = mime.split(';')[0].trim().toLowerCase();
  return EXTENSIONES.has(base) ? base : MIME_GENERICO;
}

export function rutaMedia(
  conversacionId: string,
  mensajeId: string,
  mime: string,
): string {
  return `${conversacionId}/${mensajeId}.${EXTENSIONES.get(mime) ?? 'bin'}`;
}

export function limiteRetencionMedia(ahora: Date): string {
  return new Date(
    ahora.getTime() - DIAS_RETENCION_MEDIA * MS_POR_DIA,
  ).toISOString();
}
