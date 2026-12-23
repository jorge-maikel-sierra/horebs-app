export type CanalMensajeria = 'whatsapp' | 'messenger' | 'instagram';
export type EstadoConversacion = 'bot' | 'derivado';
export type EtapaSeguimiento =
  'ninguna' | 'recordatorio_enviado' | 'oferta_enviada';

export interface ConversacionParaSeguimiento {
  id: string;
  canal: CanalMensajeria;
  identificador_externo: string;
  telefono?: string | null;
  ultima_interaccion?: string;
}

export interface ConversacionCompleta {
  id: string;
  canal: CanalMensajeria;
  identificador_externo: string;
  telefono?: string | null;
  estado: EstadoConversacion;
  seguimiento_etapa: EtapaSeguimiento;
  seguimiento_enviado_en: string | null;
  ultima_interaccion: string;
}

export type DireccionMensaje = 'entrante' | 'saliente_bot' | 'saliente_humano';

/** Fila de `conversaciones_bot.carrito_pendiente` (jsonb). */
export interface ItemCarritoPendiente {
  varianteId: string;
  cantidad: number;
  /** Pizza mitad y mitad: la variante de la otra mitad (`varianteId` es la que se cobra). */
  varianteMitadId?: string;
  /** Lo pidió por escrito el cliente y lo armó `calcular_pedido`; lo del catálogo o los botones no lo lleva. */
  escrito?: boolean;
}

export type ModalidadPedido = 'domicilio' | 'retiro' | 'local';
export type PasoCheckout =
  | 'adicionales'
  | 'modalidad'
  | 'direccion'
  | 'nombre'
  | 'telefono'
  | 'hora'
  | 'pago';

/** `conversaciones_bot.checkout` (jsonb) — en qué paso del checkout con botones va el cliente. */
export interface CheckoutWhatsapp {
  paso: PasoCheckout;
  modalidad?: ModalidadPedido;
  direccion?: string;
  /** Dirección de un pedido anterior, ofrecida con "¿Te lo llevamos a…?". */
  direccionSugerida?: string;
  nombre?: string;
  apellido?: string;
  telefono?: string;
  /** Nota que el cliente escribió al mandar el carrito del catálogo. */
  nota?: string;
  /** Franja elegida: 'ya' (lo antes posible) o 'HH:MM' en hora de Bogotá. */
  entrega?: string;
  /** Ya se le ofreció la bebida de la venta adicional: no se repite en este pedido. */
  bebidaOfrecida?: boolean;
  /** Paso `adicionales` con la pregunta de la bebida abierta (checkout-extras.ts). */
  bebidaPendiente?: boolean;
  /** Paso `adicionales`: el adicional ya elegido (id del producto) mientras se elige la pizza. */
  adicionalProductoId?: string;
  /** ISO del momento en que se le mostró el resumen con el descuento del 20%; vale unas horas (`cotizacionVigente`). */
  promocionCotizadaEn?: string;
  /** ISO del resumen que mostró la oferta del 10% del seguimiento; vale lo mismo que el del 20%. */
  ofertaCotizadaEn?: string;
  /** Una persona intervino: solo un botón lo retoma, un texto suelto no lo alimenta. */
  pausado?: boolean;
  /** Paso `adicionales`: textos cortos seguidos que no eran un adicional; al segundo se sigue sin adicionales. */
  rechazosAdicional?: number;
  /** Preguntas sobre el pedido ("¿no son 45 mil?") hechas en este paso sin avanzar. */
  dudas?: { paso: PasoCheckout; veces: number };
}

export interface MensajeConversacion {
  id: string;
  conversacion_id: string;
  direccion: DireccionMensaje;
  texto: string;
  autor_usuario_id: string | null;
  created_at: string;
  /** Archivo que mandó el cliente; `media_path` null = ya se borró. */
  media_tipo?: 'imagen' | 'audio' | 'video' | 'documento' | 'sticker' | null;
  media_path?: string | null;
}

export interface ConfiguracionSeguimiento {
  recordatorioMinutos: number;
  ofertaMinutos: number;
}
