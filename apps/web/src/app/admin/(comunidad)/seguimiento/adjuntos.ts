/** Lo que WhatsApp, Messenger e Instagram aceptan que mande el equipo. */
export const TIPOS_ADJUNTO = ['image/jpeg', 'image/png', 'application/pdf'];
export const ACEPTAR_ADJUNTO = TIPOS_ADJUNTO.join(',');
const MB = 1024 * 1024;
const MAX_IMAGEN_MB = 5;
const MAX_PDF_MB = 10;

/** null si el archivo se puede enviar; si no, el motivo para mostrarle al equipo. */
export function errorDeAdjunto(archivo: File): string | null {
  if (!TIPOS_ADJUNTO.includes(archivo.type)) {
    return 'Solo se pueden enviar imágenes JPG o PNG y archivos PDF.';
  }
  const maxMb = archivo.type === 'application/pdf' ? MAX_PDF_MB : MAX_IMAGEN_MB;
  if (archivo.size === 0) return 'El archivo está vacío.';
  return archivo.size > maxMb * MB
    ? `El archivo pesa más de ${maxMb} MB.`
    : null;
}

/** Contenido en base64 sin el prefijo `data:…;base64,`. */
export function leerBase64(archivo: File): Promise<string> {
  return new Promise((resolver, rechazar) => {
    const lector = new FileReader();
    lector.onload = () => {
      const resultado = String(lector.result);
      resolver(resultado.slice(resultado.indexOf(',') + 1));
    };
    lector.onerror = () => rechazar(new Error('No se pudo leer el archivo.'));
    lector.readAsDataURL(archivo);
  });
}
