export type CategoriaActividad =
  | 'mensaje'
  | 'plantilla'
  | 'entrega'
  | 'pedido'
  | 'anuncio'
  | 'bot'
  | 'puntos'
  | 'meta';

/** Quién produjo el evento: el cliente, el bot, una persona del equipo o un proceso automático. */
export type AutorActividad = 'cliente' | 'bot' | 'persona' | 'sistema';

export type DireccionActividad = 'entrante' | 'saliente' | 'interno';

export interface EventoActividadDto {
  /** Estable y con prefijo de su fuente (`msg:`, `plantilla:`…); sirve de key en el web. */
  id: string;
  ocurrio_en: string;
  categoria: CategoriaActividad;
  direccion: DireccionActividad;
  autor: AutorActividad;
  /** whatsapp, messenger, instagram, web, caja, meta… */
  canal: string;
  titulo: string;
  detalle: string | null;
  /** Estado de entrega o del pedido (enviado, entregado, leído, fallido…). */
  estado: string | null;
  /** Ruta del panel donde ver el detalle (ej. el pedido). */
  referencia_id: string | null;
}

export interface ConversacionActividadDto {
  id: string;
  canal: string;
  estado: string;
  ultima_interaccion: string;
}

export interface AnuncioActividadDto {
  anuncio_id: string | null;
  fuente: string | null;
  titulo: string | null;
  capturado_en: string;
  /** Dónde se vio: el chat del bot o el pedido que quedó ligado. */
  via: 'conversacion' | 'pedido';
}

export interface ActividadClienteDto {
  eventos: EventoActividadDto[];
  /** Cursor (`ocurrio_en` del último evento) para pedir la página anterior; null si no hay más. */
  siguiente: string | null;
  conversaciones: ConversacionActividadDto[];
  anuncios: AnuncioActividadDto[];
  /** El cliente pidió no recibir promociones (`contactos_sin_promociones`). */
  sin_promociones: boolean;
}

export interface ConsultaActividad {
  limit?: number;
  antes?: string;
}

export const MENSAJE_SELECT =
  'id, conversacion_id, direccion, texto, created_at, media_tipo, autor_usuario_id';
export const PLANTILLA_SELECT =
  'id, clave, plantilla, mensaje_id, telefono, estado, error, enviado_en, entregado_en, leido_en, fallo_detalle';
export const PEDIDO_ACTIVIDAD_SELECT =
  'id, canal, estado, total, created_at, pagado_en, pago_estado, comprobante_recibido_en, recompra_enviada_en, origen_fuente, origen_anuncio_id, origen_ref, conversacion_id';
export const CONVERSACION_ACTIVIDAD_SELECT =
  'id, canal, estado, ultima_interaccion, origen_fuente, origen_anuncio_id, origen_titulo, origen_capturado_en, derivado_en, seguimiento_etapa, seguimiento_enviado_en, oferta_enviada_en';

export interface FilaMensajeActividad {
  id: string;
  conversacion_id: string;
  direccion: 'entrante' | 'saliente_bot' | 'saliente_humano';
  texto: string;
  created_at: string;
  media_tipo: string | null;
  autor_usuario_id: string | null;
}

export interface FilaPlantillaActividad {
  id: string;
  clave: string;
  plantilla: string;
  mensaje_id: string | null;
  telefono: string;
  estado: string;
  error: string | null;
  enviado_en: string;
  entregado_en: string | null;
  leido_en: string | null;
  fallo_detalle: string | null;
}

export interface FilaPedidoActividad {
  id: string;
  canal: string;
  estado: string;
  total: number;
  created_at: string;
  pagado_en: string | null;
  pago_estado: string | null;
  comprobante_recibido_en: string | null;
  recompra_enviada_en: string | null;
  origen_fuente: string | null;
  origen_anuncio_id: string | null;
  origen_ref: string | null;
  conversacion_id: string | null;
}

export interface FilaConversacionActividad {
  id: string;
  canal: string;
  estado: string;
  ultima_interaccion: string;
  origen_fuente: string | null;
  origen_anuncio_id: string | null;
  origen_titulo: string | null;
  origen_capturado_en: string | null;
  derivado_en: string | null;
  seguimiento_etapa: string | null;
  seguimiento_enviado_en: string | null;
  oferta_enviada_en: string | null;
}

export interface FilaPuntosActividad {
  id: string;
  tipo: string;
  puntos: number;
  motivo: string | null;
  created_at: string;
}

export interface FilaEventoMetaActividad {
  evento: string;
  referencia_id: string;
  enviado_en: string;
}

export const LOG_SELECT =
  'id, id_externo, estado, created_at, enviado_en, fallo_detalle, categoria';

export interface FilaLogActividad {
  id: string;
  id_externo: string;
  estado: string;
  created_at: string;
  enviado_en: string | null;
  fallo_detalle: string | null;
  categoria: string | null;
}
