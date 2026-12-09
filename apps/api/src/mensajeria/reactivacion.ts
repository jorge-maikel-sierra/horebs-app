import { CODIGO_NO_ENTREGABLE } from './entregas-whatsapp';
import { MS_DIA } from './fechas-bogota';

const DIGITOS_TELEFONO = 10;
/** Porcentaje con un decimal. */
const ESCALA_PORCENTAJE = 1000;
const DECIMALES = 10;

/**
 * Reactivación de los clientes del sitio viejo que no han vuelto (decisión
 * de Jorge, 8 dic 2026): se les manda la oferta del mes por tandas y, si no
 * contestan en unos días, quedan marcados aparte (posible número cambiado o
 * ya no viven en la ciudad). Todo puro: el servicio trae los datos.
 */
export const ESTADOS_REACTIVACION = [
  'pendiente',
  'enviado',
  'respondio',
  'pidio',
  'leyo_sin_responder',
  'no_leyo',
  'numero_invalido',
  'no_entregado',
  'baja',
  'ya_volvio',
  'error',
] as const;
export type EstadoReactivacion = (typeof ESTADOS_REACTIVACION)[number];

/** Los que todavía pueden cambiar: se revisan en cada corrida. */
export const ESTADOS_ABIERTOS: EstadoReactivacion[] = ['enviado', 'respondio'];

export interface FilaReactivacion {
  telefono: string;
  nombre: string | null;
  estado: EstadoReactivacion;
  enviado_en: string | null;
  pedido_id: string | null;
}

export interface SenalesReactivacion {
  /** Primer pedido del teléfono dentro de la ventana tras el envío. */
  pedidoId: string | null;
  /** Escribió o tocó un botón después del envío. */
  respondio: boolean;
  baja: boolean;
  leido: boolean;
  falloCodigo: number | null;
}

export interface PedidoTelefono {
  id: string;
  fecha: Date;
  /** Últimos 10 dígitos del teléfono del cliente. */
  telefono10: string;
}

/** Últimos 10 dígitos: así se cruzan wa_id (57…) y teléfonos digitados. */
export function telefono10(telefono: string | null | undefined): string {
  return (telefono ?? '').replace(/\D/g, '').slice(-DIGITOS_TELEFONO);
}

/**
 * Nuevo estado de un contacto ya enviado. El pedido gana a todo; después la
 * baja y el fallo de Meta; luego la respuesta. Pasados `dias` sin nada, se
 * separa entre quien leyó y quien ni siquiera lo leyó.
 */
export function clasificar(
  fila: Pick<FilaReactivacion, 'estado' | 'enviado_en'>,
  senales: SenalesReactivacion,
  ahora: Date,
  dias: number,
): EstadoReactivacion {
  if (senales.pedidoId) return 'pidio';
  if (senales.baja) return 'baja';
  if (senales.falloCodigo !== null) {
    return senales.falloCodigo === CODIGO_NO_ENTREGABLE
      ? 'numero_invalido'
      : 'no_entregado';
  }
  if (senales.respondio) return 'respondio';
  const enviado = fila.enviado_en ? Date.parse(fila.enviado_en) : NaN;
  if (Number.isNaN(enviado) || ahora.getTime() - enviado < dias * MS_DIA) {
    return fila.estado;
  }
  return senales.leido ? 'leyo_sin_responder' : 'no_leyo';
}

/** Primer pedido del teléfono entre el envío y `dias` después. */
export function pedidoTrasEnvio(
  pedidos: PedidoTelefono[],
  telefono: string,
  enviadoEn: string,
  dias: number,
): string | null {
  const desde = Date.parse(enviadoEn);
  const hasta = desde + dias * MS_DIA;
  const tel = telefono10(telefono);
  const primero = pedidos
    .filter(
      (p) =>
        p.telefono10 === tel &&
        p.fecha.getTime() >= desde &&
        p.fecha.getTime() <= hasta,
    )
    .sort((a, b) => a.fecha.getTime() - b.fecha.getTime())[0];
  return primero?.id ?? null;
}

export interface ResumenReactivacionDto {
  activa: boolean;
  max_dia: number;
  dias_sin_respuesta: number;
  total: number;
  por_estado: Record<EstadoReactivacion, number>;
  /** Todos los que ya recibieron el mensaje (o se intentó). */
  enviados: number;
  pedidos: number;
  ventas: number;
  /** Respondieron o pidieron, sobre los enviados. null sin envíos. */
  tasa_respuesta: number | null;
  tasa_pedido: number | null;
}

const NO_ENVIADOS = new Set<EstadoReactivacion>([
  'pendiente',
  'ya_volvio',
  'error',
]);

function porcentaje(parte: number, total: number): number | null {
  return total > 0
    ? Math.round((parte / total) * ESCALA_PORCENTAJE) / DECIMALES
    : null;
}

export function resumir(
  estados: EstadoReactivacion[],
  ventas: number,
  config: { activa: boolean; maxDia: number; dias: number },
): ResumenReactivacionDto {
  const conteo = new Map<EstadoReactivacion, number>(
    ESTADOS_REACTIVACION.map((e) => [e, 0]),
  );
  for (const e of estados) conteo.set(e, (conteo.get(e) ?? 0) + 1);
  const de = (e: EstadoReactivacion): number => conteo.get(e) ?? 0;
  const enviados = estados.filter((e) => !NO_ENVIADOS.has(e)).length;
  const pedidos = de('pidio');
  return {
    activa: config.activa,
    max_dia: config.maxDia,
    dias_sin_respuesta: config.dias,
    total: estados.length,
    por_estado: Object.fromEntries(conteo) as Record<
      EstadoReactivacion,
      number
    >,
    enviados,
    pedidos,
    ventas,
    tasa_respuesta: porcentaje(de('respondio') + pedidos, enviados),
    tasa_pedido: porcentaje(pedidos, enviados),
  };
}
