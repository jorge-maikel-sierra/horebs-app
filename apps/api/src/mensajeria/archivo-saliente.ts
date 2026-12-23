import { BadRequestException } from '@nestjs/common';
import type { CanalMensajeria } from './conversaciones.tipos';
import { destinatarioWhatsapp } from './id-whatsapp';

const BYTES_POR_KB = 1024;
const BYTES_POR_MB = BYTES_POR_KB * BYTES_POR_KB;
/** Base64 pesa 4/3 del original. */
const BASE64_NUMERADOR = 4;
const BASE64_DENOMINADOR = 3;
/** WhatsApp no acepta fotos de más de 5 MB. */
const MAX_MB_IMAGEN = 5;
const MAX_MB_PDF = 10;
export const MAX_LEYENDA = 1000;
/** Tope de la cadena base64 que llega en el JSON. */
export const MAX_BASE64 =
  Math.ceil(
    (MAX_MB_PDF * BYTES_POR_MB * BASE64_NUMERADOR) / BASE64_DENOMINADOR,
  ) + BASE64_NUMERADOR;

const MIME_IMAGEN = ['image/jpeg', 'image/png'];
const MIME_PDF = 'application/pdf';
export const MIME_ARCHIVO_SALIENTE = [...MIME_IMAGEN, MIME_PDF];

/** Primeros bytes (en hex) de cada formato. */
const FIRMAS = new Map([
  ['image/jpeg', 'ffd8ff'],
  ['image/png', '89504e47'],
  ['application/pdf', '25504446'],
]);

export type TipoArchivoSaliente = 'imagen' | 'documento';

export interface ArchivoSaliente {
  tipo: TipoArchivoSaliente;
  mime: string;
  datos: Buffer;
  nombre: string;
}

export interface EntradaArchivo {
  nombre: string;
  mime: string;
  datos_base64: string;
}

/** Sin rutas ni caracteres raros: el nombre viaja al cliente tal cual. */
export function nombreSeguro(nombre: string, mime: string): string {
  const base = nombre
    .split(/[\\/]/)
    .pop()!
    .replace(/[^\p{L}\p{N}._ -]/gu, '')
    .trim()
    .slice(0, 100);
  const ext = mime === MIME_PDF ? 'pdf' : mime === 'image/png' ? 'png' : 'jpg';
  return base || `archivo.${ext}`;
}

/** Decodifica y comprueba que el contenido sea de verdad lo que dice el tipo. */
export function leerArchivoSaliente(entrada: EntradaArchivo): ArchivoSaliente {
  const mime = entrada.mime.trim().toLowerCase();
  if (!MIME_ARCHIVO_SALIENTE.includes(mime)) {
    throw new BadRequestException(
      'Solo se pueden enviar imágenes JPG o PNG y PDF.',
    );
  }
  const datos = Buffer.from(entrada.datos_base64, 'base64');
  const esPdf = mime === MIME_PDF;
  const maxMb = esPdf ? MAX_MB_PDF : MAX_MB_IMAGEN;
  if (datos.length === 0) {
    throw new BadRequestException('El archivo está vacío.');
  }
  if (datos.length > maxMb * BYTES_POR_MB) {
    throw new BadRequestException(`El archivo pesa más de ${maxMb} MB.`);
  }
  const firma = FIRMAS.get(mime) ?? '';
  if (!datos.subarray(0, firma.length).toString('hex').startsWith(firma)) {
    throw new BadRequestException(
      'El contenido no coincide con el tipo de archivo.',
    );
  }
  return {
    tipo: esPdf ? 'documento' : 'imagen',
    mime,
    datos,
    nombre: nombreSeguro(entrada.nombre, mime),
  };
}

/** Instagram no entrega PDF por su API de mensajes. */
export function exigirCanalAdmiteArchivo(
  canal: CanalMensajeria,
  tipo: TipoArchivoSaliente,
): void {
  if (canal === 'instagram' && tipo === 'documento') {
    throw new BadRequestException(
      'Instagram no permite enviar PDF por el chat: manda una imagen.',
    );
  }
}

/** Lo que queda escrito en el historial; el panel quita la etiqueta y muestra el archivo. */
export function textoHistorialArchivo(
  tipo: TipoArchivoSaliente,
  leyenda: string,
): string {
  const etiqueta = tipo === 'imagen' ? '📎 Imagen' : '📎 Documento';
  return leyenda ? `${etiqueta}: ${leyenda}` : etiqueta;
}

export interface EnvioArchivo {
  tipo: TipoArchivoSaliente;
  nombre: string;
  /** URL firmada y temporal desde la que Meta baja el archivo. */
  url: string;
  leyenda: string;
}

function cuerpoArchivoWhatsapp(envio: EnvioArchivo): Record<string, unknown> {
  const caption = envio.leyenda || undefined;
  if (envio.tipo === 'imagen') {
    return { type: 'image', image: { link: envio.url, caption } };
  }
  return {
    type: 'document',
    document: { link: envio.url, filename: envio.nombre, caption },
  };
}

function cuerpoArchivoSocial(
  destinatarioId: string,
  envio: EnvioArchivo,
): Record<string, unknown> {
  return {
    recipient: { id: destinatarioId },
    messaging_type: 'RESPONSE',
    message: {
      attachment: {
        type: envio.tipo === 'imagen' ? 'image' : 'file',
        payload: { url: envio.url, is_reusable: false },
      },
    },
  };
}

/** Cuerpo del mensaje con el archivo, según el canal. */
export function cuerpoArchivo(
  canal: CanalMensajeria,
  destinatarioId: string,
  envio: EnvioArchivo,
): Record<string, unknown> {
  return canal === 'whatsapp'
    ? {
        ...destinatarioWhatsapp(destinatarioId),
        ...cuerpoArchivoWhatsapp(envio),
      }
    : cuerpoArchivoSocial(destinatarioId, envio);
}
