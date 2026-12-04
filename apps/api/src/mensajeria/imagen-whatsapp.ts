import { MS_POR_HORA, MS_POR_SEGUNDO } from '../common/tiempo';

/**
 * WhatsApp baja la foto del encabezado por su cuenta, después de aceptar el
 * mensaje: si pesa más de 5 MB o no es JPEG/PNG el mensaje falla en silencio
 * y el cliente no recibe nada. Por eso se revisa antes con un HEAD. Varias
 * fotos del catálogo (PNG de 7–8 MB, dic 2026) no pasan.
 */

// 5 MB, el tope de WhatsApp para imágenes.
const MAX_BYTES = 5_242_880;
const TIPOS = ['image/jpeg', 'image/png'];
const SEGUNDOS_ESPERA = 3;
const HORAS_VIGENCIA = 6;
const ESPERA_MS = SEGUNDOS_ESPERA * MS_POR_SEGUNDO;
const VIGENCIA_MS = HORAS_VIGENCIA * MS_POR_HORA;

type Consulta = (url: string) => Promise<Response>;

const cache = new Map<string, { apta: boolean; hasta: number }>();

function consultaHead(url: string): Promise<Response> {
  return fetch(url, {
    method: 'HEAD',
    signal: AbortSignal.timeout(ESPERA_MS),
  });
}

/** La respuesta del HEAD describe una foto que WhatsApp acepta de encabezado. */
export function esAptaWhatsapp(res: Response): boolean {
  const tipo = (res.headers.get('content-type') ?? '').split(';')[0].trim();
  const bytes = Number(res.headers.get('content-length'));
  return (
    res.ok &&
    TIPOS.includes(tipo) &&
    Number.isFinite(bytes) &&
    bytes > 0 &&
    bytes <= MAX_BYTES
  );
}

/** true si la foto puede ir de encabezado; ante cualquier duda, false (sale sin foto). */
export async function imagenAptaWhatsapp(
  url: string,
  consultar: Consulta = consultaHead,
  ahora = Date.now(),
): Promise<boolean> {
  const guardada = cache.get(url);
  if (guardada && guardada.hasta > ahora) return guardada.apta;
  const apta = await consultar(url)
    .then(esAptaWhatsapp)
    .catch(() => false);
  cache.set(url, { apta, hasta: ahora + VIGENCIA_MS });
  return apta;
}
