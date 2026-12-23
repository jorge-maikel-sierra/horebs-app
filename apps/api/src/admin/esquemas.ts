import { ROLES } from '../auth/roles.decorator';
import { METODOS_PAGO } from '../common/metodos-pago';
import {
  MAX_BASE64,
  MAX_LEYENDA,
  MIME_ARCHIVO_SALIENTE,
} from '../mensajeria/archivo-saliente';
import {
  Esquema,
  booleano,
  enumerado,
  fecha,
  lista,
  numero,
  objeto,
  opcional,
  texto,
  uuid,
} from '../common/validacion';
import {
  CANALES_CAMPANA,
  EXTENSIONES_CREATIVO,
} from './campanas-mensajeria.tipos';
import {
  ESTADOS_INICIALES_VENTA,
  ESTADOS_PEDIDO,
  MODALIDADES_VENTA,
  ORIGENES_VENTA,
} from './pedidos-admin.tipos';

/** `cliente` e `items` traen objetos anidados: el service los valida campo por campo. */
export const ESQUEMA_VENTA: Esquema = {
  cliente: objeto(),
  modalidad: enumerado(MODALIDADES_VENTA),
  direccion_entrega: opcional(texto({ max: 300 })),
  mesa: opcional(texto({ max: 40 })),
  costo_domicilio: opcional(numero({ min: 0 })),
  metodo_pago: enumerado(METODOS_PAGO),
  pago_efectivo: opcional(numero({ min: 1 })),
  notas: opcional(texto({ max: 1000 })),
  estado: opcional(enumerado(ESTADOS_INICIALES_VENTA)),
  origen: opcional(enumerado([...ORIGENES_VENTA])),
  origen_campana_id: opcional(texto({ max: 64 })),
  campana_mensajeria_id: opcional(uuid()),
  items: lista(),
  usar_puntos: opcional(booleano()),
  descuento: opcional(numero({ min: 0 })),
  por_cobrar: opcional(booleano()),
};

/** Sin precio, descuento ni cobro: un campo de la caja aquí es 400. */
export const ESQUEMA_PEDIDO_SALON: Esquema = {
  mesa: texto({ max: 40 }),
  cliente_nombre: opcional(texto({ min: 0, max: 80 })),
  notas: opcional(texto({ min: 0, max: 1000 })),
  items: lista(),
};

export const ESQUEMA_CANCELAR_SALON: Esquema = {
  estado: enumerado(['cancelado']),
};

/** Lo único que un domiciliario cambia de un pedido. */
export const ESQUEMA_ESTADO_REPARTO: Esquema = {
  estado: enumerado(['en_camino', 'entregado']),
};

const MAX_COSTO_CAMPANA = 100_000_000;
const NOMBRE_CAMPANA = texto({ max: 120 });
const CANAL_CAMPANA = enumerado(CANALES_CAMPANA);
const MENSAJE_CAMPANA = texto({ max: 4000 });
const COSTO_CAMPANA = opcional(numero({ min: 0, max: MAX_COSTO_CAMPANA }));
const DESTINATARIOS_CAMPANA = opcional(numero({ min: 0, entero: true }));

export const ESQUEMA_CREAR_CAMPANA_MENSAJERIA: Esquema = {
  nombre: NOMBRE_CAMPANA,
  canal: CANAL_CAMPANA,
  mensaje: MENSAJE_CAMPANA,
  enviada_en: fecha(),
  costo: COSTO_CAMPANA,
  destinatarios: DESTINATARIOS_CAMPANA,
};

export const ESQUEMA_EDITAR_CAMPANA_MENSAJERIA: Esquema = {
  nombre: opcional(NOMBRE_CAMPANA),
  canal: opcional(CANAL_CAMPANA),
  mensaje: opcional(MENSAJE_CAMPANA),
  enviada_en: opcional(fecha()),
  costo: COSTO_CAMPANA,
  destinatarios: DESTINATARIOS_CAMPANA,
  activa: opcional(booleano()),
};

export const ESQUEMA_SUBIR_CREATIVO: Esquema = {
  extension: enumerado(EXTENSIONES_CREATIVO),
};

export const ESQUEMA_MODULO: Esquema = {
  activo: booleano(),
};

export const ESQUEMA_ASIGNAR_ROL: Esquema = {
  email: texto({ max: 254 }),
  rol: enumerado(ROLES),
  cedula: opcional(texto({ max: 20 })),
};

/** `acceso: null` borra el ajuste y la persona vuelve a lo que le da su rol. */
export const ESQUEMA_PERMISO_USUARIO: Esquema = {
  acceso: (valor) => (valor === null ? null : booleano()(valor)),
};

export const ESQUEMA_ACTIVO_USUARIO: Esquema = {
  activo: booleano(),
};

/** La cocina solo mueve el pedido por su tramo: al horno, o ya hecho. */
export const ESQUEMA_ESTADO_COCINA: Esquema = {
  estado: enumerado(['en_preparacion', 'en_camino', 'entregado']),
};

export const ESQUEMA_CONFIGURACION_CORREOS: Esquema = {
  correo_domiciliario: opcional(texto({ max: 254 })),
  correo_avisos_bot: opcional(texto({ max: 254 })),
};

export const ESQUEMA_CORREO_DOMICILIARIO: Esquema = {
  correo: texto({ max: 254 }),
  nombre: opcional(texto({ max: 80 })),
};

export const ESQUEMA_ACTIVO_CORREO_DOMICILIARIO: Esquema = {
  activo: booleano(),
};

export const ESQUEMA_SEGUIMIENTO_CONFIG: Esquema = {
  recordatorio_minutos: numero({ min: 1, entero: true }),
  oferta_minutos: numero({ min: 1, entero: true }),
};

export const ESQUEMA_ESTADO_CONVERSACION: Esquema = {
  estado: texto({ max: 30 }),
};

export const ESQUEMA_MENSAJE_CONVERSACION: Esquema = {
  texto: texto({ max: 4000 }),
};

/** La foto o el PDF viajan en base64: el tamaño real lo comprueba el service. */
export const ESQUEMA_ARCHIVO_CONVERSACION: Esquema = {
  nombre: texto({ max: 255 }),
  mime: enumerado(MIME_ARCHIVO_SALIENTE),
  datos_base64: texto({ max: MAX_BASE64 }),
  leyenda: opcional(texto({ min: 0, max: MAX_LEYENDA })),
};

/** `items` trae líneas anidadas: el service las valida una por una. */
export const ESQUEMA_EDITAR_PEDIDO: Esquema = {
  metodo_pago: opcional(enumerado(METODOS_PAGO)),
  pago_efectivo: opcional(numero({ min: 1 })),
  estado: opcional(enumerado(ESTADOS_PEDIDO)),
  cobrado: opcional(booleano()),
  items: opcional(lista()),
};

export const ESQUEMA_PERFIL_MENSAJERIA: Esquema = {};

/** Instagram acepta hasta 2.200 caracteres en un comentario. */
export const ESQUEMA_COMENTARIO_INSTAGRAM: Esquema = {
  texto: texto({ max: 2200 }),
};

export const ESQUEMA_OCULTAR_COMENTARIO: Esquema = {
  oculto: booleano(),
};

export const ESQUEMA_RESPUESTA_RAPIDA: Esquema = {
  atajo: texto({ max: 31 }),
  texto: texto({ max: 4000 }),
};

export const ESQUEMA_ACTIVO_COMBO: Esquema = {
  activo: booleano(),
};

export const ESQUEMA_EDITAR_VARIANTE: Esquema = {
  precio: opcional(numero({ min: 0, entero: true })),
  activo: opcional(booleano()),
};

export const ESQUEMA_MESA: Esquema = {
  nombre: texto({ max: 40 }),
  capacidad: opcional(numero({ min: 1, max: 50, entero: true })),
};

/** `domiciliario_id` null quita al domiciliario asignado. */
export const ESQUEMA_ASIGNAR_DOMICILIARIO: Esquema = {
  domiciliario_id: (v) => (v === null ? null : uuid()(v)),
};

export const ESQUEMA_ZONA_DOMICILIO: Esquema = {
  nombre: texto({ max: 60 }),
  barrios: opcional(texto({ min: 0, max: 2000 })),
};

/** `zona_id` null quita la zona del pedido. */
export const ESQUEMA_ZONA_PEDIDO: Esquema = {
  zona_id: (v) => (v === null ? null : uuid()(v)),
};
