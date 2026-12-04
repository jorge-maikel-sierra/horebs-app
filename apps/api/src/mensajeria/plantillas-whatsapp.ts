import { BOTON } from './checkout-whatsapp';
import { diaLocal, diasEntre, horaLocal, MS_DIA } from './fechas-bogota';
import {
  habitoDeCliente,
  productoPrincipal,
  recompraHabitualDeHoy,
} from './recompra-habitual';

export { diaLocal, diasEntre, horaLocal, MS_DIA, productoPrincipal };

/**
 * Plantillas de WhatsApp aprobadas por Meta (28 nov 2026) y las reglas de
 * cuándo mandar cada una. Todo puro: el servicio solo trae los datos y envía.
 */
export type TipoPlantilla =
  | 'resena_dia1'
  | 'recompra_dia10'
  | 'recompra_habitual'
  | 'dormido_dia30'
  | 'ultimo_dia60'
  | 'viernes'
  | 'novenas'
  | 'nochebuena';

export interface DefinicionPlantilla {
  /** Nombre en Meta. */
  nombre: string;
  /** Cuenta para el tope de promociones por semana. */
  promocional: boolean;
  /** Payload de cada botón de respuesta rápida, en el orden de la plantilla. */
  botones: string[];
  /** Hora local (Bogotá) desde la que se manda. */
  desdeHora: number;
}

const DEFINICIONES: Record<TipoPlantilla, DefinicionPlantilla> = {
  resena_dia1: {
    nombre: 'horebs_resena_dia1',
    promocional: false,
    botones: [],
    desdeHora: 18,
  },
  recompra_dia10: {
    nombre: 'horebs_recompra_dia10',
    promocional: true,
    botones: [BOTON.loMismo, BOTON.verMenu, BOTON.noRecibir],
    desdeHora: 17,
  },
  /**
   * Misma plantilla aprobada que la del día 10 (nombre y producto del último
   * pedido), pero el día y la hora en que el cliente suele pedir. La hora
   * real sale de su costumbre: esta es solo el piso.
   */
  recompra_habitual: {
    nombre: 'horebs_recompra_dia10',
    promocional: true,
    botones: [BOTON.loMismo, BOTON.verMenu, BOTON.noRecibir],
    desdeHora: 11,
  },
  dormido_dia30: {
    nombre: 'horebs_cliente_dormido_dia30',
    promocional: true,
    botones: [BOTON.otraCosa, BOTON.verMenu, BOTON.noRecibir],
    desdeHora: 17,
  },
  ultimo_dia60: {
    nombre: 'horebs_ultimo_mensaje_dia60',
    promocional: true,
    botones: [BOTON.otraCosa, BOTON.noRecibir],
    desdeHora: 17,
  },
  viernes: {
    nombre: 'horebs_viernes_cena',
    promocional: true,
    botones: [BOTON.otraCosa, BOTON.verMenu, BOTON.noRecibir],
    desdeHora: 17,
  },
  novenas: {
    nombre: 'horebs_novenas_inicio',
    promocional: true,
    botones: [BOTON.otraCosa, BOTON.verMenu, BOTON.noRecibir],
    desdeHora: 17,
  },
  nochebuena: {
    nombre: 'horebs_nochebuena',
    promocional: true,
    botones: [BOTON.otraCosa, BOTON.verMenu, BOTON.noRecibir],
    desdeHora: 17,
  },
};

export const PLANTILLAS: ReadonlyMap<TipoPlantilla, DefinicionPlantilla> =
  new Map(
    Object.entries(DEFINICIONES) as [TipoPlantilla, DefinicionPlantilla][],
  );

export function definicion(tipo: TipoPlantilla): DefinicionPlantilla {
  const def = PLANTILLAS.get(tipo);
  if (!def) throw new Error(`Plantilla desconocida: ${tipo}`);
  return def;
}

/** Difusiones de fecha fija a clientes recurrentes. */
export const DIFUSIONES_ESPECIALES: { fecha: string; tipo: TipoPlantilla }[] = [
  { fecha: '2026-12-16', tipo: 'novenas' },
  { fecha: '2026-12-23', tipo: 'nochebuena' },
];

/** Viernes sin difusión: festivos de cierre o días sin servicio. */
export const VIERNES_SIN_DIFUSION = new Set(['2026-12-25', '2027-01-01']);

/** Nunca se escribe después de esta hora local. */
export const HORA_LIMITE = 21;
const HORA_INICIO = 9;
const DIAS_SIN_PROMOS_TRAS_PEDIDO = 3;
const MAX_PROMOS_SEMANA = 2;
const SIN_RESPUESTA_PARA_PAUSAR = 2;
const DIAS_RECURRENTE_ACTIVO = 60;
const PEDIDOS_PARA_RECURRENTE = 2;
/** Margen para no perder un envío si el servicio estuvo caído uno o dos días. */
const MARGEN_DIAS = 2;
const DIA_RECOMPRA = 10;
const DIA_DORMIDO = 30;
const DIA_ULTIMO = 60;
const DIAS_SEMANA = 7;
const VIERNES = 5;
/** 'YYYY-MM-DD' → mes; diciembre. */
const PATRON_DICIEMBRE = /^\d{4}-12-/;

export interface PedidoHistorial {
  id: string;
  fecha: Date;
  /** Producto principal del pedido ("pizza hawaiana personal"), si se conoce. */
  producto?: string | null;
}

export interface ClienteHistorial {
  clienteId: string;
  nombre: string | null;
  /** wa_id: 57 + 10 dígitos. */
  telefono: string;
  /** En orden cronológico. */
  pedidos: PedidoHistorial[];
}

export interface EnvioPrevio {
  clave: string;
  fecha: Date;
  promocional: boolean;
}

export interface EstadoContacto {
  sinPromociones: boolean;
  /** Ya le escribió al bot alguna vez (tiene conversación de WhatsApp). */
  conversoConBot: boolean;
  ultimaInteraccion: Date | null;
  /** Envíos de los últimos 30 días. */
  envios: EnvioPrevio[];
}

export interface OpcionesPlan {
  /** 'bot': solo a quien ya le escribió al bot; 'todos': a toda la base. */
  audiencia: 'bot' | 'todos';
  /** Frase del mes para el día 30 y el viernes. */
  motivo: string;
}

export interface EnvioPlanificado {
  clave: string;
  tipo: TipoPlantilla;
  clienteId: string;
  telefono: string;
  parametros: string[];
}

const ESTADO_VACIO: EstadoContacto = {
  sinPromociones: false,
  conversoConBot: false,
  ultimaInteraccion: null,
  envios: [],
};

function esViernes(dia: string): boolean {
  return new Date(`${dia}T12:00:00Z`).getUTCDay() === VIERNES;
}

export function primerNombre(nombre: string | null): string {
  const primero = (nombre ?? '').trim().split(/\s+/)[0] ?? '';
  if (!primero || /\d/.test(primero)) return 'amigo';
  return primero.charAt(0).toUpperCase() + primero.slice(1).toLowerCase();
}

/** Frase del mes por defecto: en diciembre, el Combo Personal. */
export function motivoPorDefecto(ahora: Date): string {
  return PATRON_DICIEMBRE.test(diaLocal(ahora))
    ? 'En diciembre tenemos el Combo Personal: pizza personal de jamón y queso, bebida y domicilio por $21.900.'
    : 'Tu pizza favorita sale del horno en minutos.';
}

function parametrosDe(
  tipo: TipoPlantilla,
  cliente: ClienteHistorial,
  motivo: string,
): string[] {
  const nombre = primerNombre(cliente.nombre);
  switch (tipo) {
    case 'recompra_dia10':
    case 'recompra_habitual': {
      const ultimo = cliente.pedidos[cliente.pedidos.length - 1];
      return [nombre, ultimo?.producto?.trim() || 'pizza de siempre'];
    }
    case 'dormido_dia30':
    case 'viernes':
      return [nombre, motivo];
    default:
      return [nombre];
  }
}

/** Dos plantillas seguidas sin respuesta pausan al contacto 30 días. */
function estaPausado(estado: EstadoContacto): boolean {
  const desde = estado.ultimaInteraccion?.getTime() ?? 0;
  return (
    estado.envios.filter((e) => e.fecha.getTime() > desde).length >=
    SIN_RESPUESTA_PARA_PAUSAR
  );
}

function enRango(dias: number, base: number): boolean {
  return dias >= base && dias <= base + MARGEN_DIAS;
}

type Eleccion = {
  tipo: TipoPlantilla;
  clave: string;
  /** Hora propia del cliente; si no, la de la plantilla. */
  desdeHora?: number;
} | null;

/** Hace falta el producto del último pedido: día 10 o recompra por costumbre. */
export function necesitaProducto(
  cliente: ClienteHistorial,
  hoy: string,
): boolean {
  const ultimo = cliente.pedidos[cliente.pedidos.length - 1];
  if (!ultimo) return false;
  const dias = diasEntre(diaLocal(ultimo.fecha), hoy);
  return (
    enRango(dias, DIA_RECOMPRA) ||
    recompraHabitualDeHoy(cliente, habitoDeCliente(cliente), hoy, dias) !== null
  );
}

/**
 * Secuencia tras el último pedido: reseña, día 10, día 30 y día 60. Quien
 * tiene costumbre no recibe el día 10: ya recibe la recompra en su día.
 */
function secuenciaDePedido(
  cliente: ClienteHistorial,
  dias: number,
  conHabito: boolean,
): Eleccion {
  const ultimo = cliente.pedidos[cliente.pedidos.length - 1];
  if (cliente.pedidos.length === 1 && dias >= 1 && dias <= MARGEN_DIAS) {
    return { tipo: 'resena_dia1', clave: `resena:${cliente.clienteId}` };
  }
  const pasos: [number, TipoPlantilla, string][] = [
    [DIA_RECOMPRA, 'recompra_dia10', 'dia10'],
    [DIA_DORMIDO, 'dormido_dia30', 'dia30'],
    [DIA_ULTIMO, 'ultimo_dia60', 'dia60'],
  ];
  const paso = pasos.find(
    ([base, tipo]) =>
      enRango(dias, base) && !(conHabito && tipo === 'recompra_dia10'),
  );
  return paso ? { tipo: paso[1], clave: `${paso[2]}:${ultimo.id}` } : null;
}

/** Difusión a recurrentes: fecha especial o viernes. */
function difusionDeHoy(cliente: ClienteHistorial, hoy: string): Eleccion {
  const especial = DIFUSIONES_ESPECIALES.find((d) => d.fecha === hoy);
  if (especial) {
    return {
      tipo: especial.tipo,
      clave: `${especial.tipo}:${hoy}:${cliente.clienteId}`,
    };
  }
  if (esViernes(hoy) && !VIERNES_SIN_DIFUSION.has(hoy)) {
    return { tipo: 'viernes', clave: `viernes:${hoy}:${cliente.clienteId}` };
  }
  return null;
}

/** Qué plantilla le toca hoy a un cliente (como mucho una), sin aplicar topes. */
function tipoParaHoy(cliente: ClienteHistorial, hoy: string): Eleccion {
  const ultimo = cliente.pedidos[cliente.pedidos.length - 1];
  if (!ultimo) return null;
  const dias = diasEntre(diaLocal(ultimo.fecha), hoy);
  const habito = habitoDeCliente(cliente);
  const habitual = recompraHabitualDeHoy(cliente, habito, hoy, dias);
  if (habitual) return habitual;
  const secuencia = secuenciaDePedido(cliente, dias, habito !== null);
  if (secuencia) return secuencia;
  const recurrente =
    cliente.pedidos.length >= PEDIDOS_PARA_RECURRENTE &&
    dias <= DIAS_RECURRENTE_ACTIVO;
  return recurrente ? difusionDeHoy(cliente, hoy) : null;
}

/** El contacto no recibe nada hoy: baja, audiencia, pausa o ya recibió algo hoy. */
function contactoBloqueado(
  estado: EstadoContacto,
  hoy: string,
  opciones: OpcionesPlan,
): boolean {
  return (
    estado.sinPromociones ||
    (opciones.audiencia === 'bot' && !estado.conversoConBot) ||
    estaPausado(estado) ||
    estado.envios.some((e) => diaLocal(e.fecha) === hoy)
  );
}

/** Topes de las promociones: 3 días sin promos tras un pedido y 2 por semana. */
function superaTopes(
  cliente: ClienteHistorial,
  estado: EstadoContacto,
  ahora: Date,
): boolean {
  const ultimo = cliente.pedidos[cliente.pedidos.length - 1];
  const hoy = diaLocal(ahora);
  if (
    ultimo &&
    diasEntre(diaLocal(ultimo.fecha), hoy) < DIAS_SIN_PROMOS_TRAS_PEDIDO
  ) {
    return true;
  }
  const haceUnaSemana = ahora.getTime() - DIAS_SEMANA * MS_DIA;
  const promosSemana = estado.envios.filter(
    (e) => e.promocional && e.fecha.getTime() >= haceUnaSemana,
  ).length;
  return promosSemana >= MAX_PROMOS_SEMANA;
}

function envioDeCliente(
  cliente: ClienteHistorial,
  estado: EstadoContacto,
  ahora: Date,
  opciones: OpcionesPlan,
): EnvioPlanificado | null {
  const hoy = diaLocal(ahora);
  if (contactoBloqueado(estado, hoy, opciones)) return null;
  const elegido = tipoParaHoy(cliente, hoy);
  if (!elegido) return null;
  const def = definicion(elegido.tipo);
  if (horaLocal(ahora) < (elegido.desdeHora ?? def.desdeHora)) return null;
  if (estado.envios.some((e) => e.clave === elegido.clave)) return null;
  if (def.promocional && superaTopes(cliente, estado, ahora)) return null;
  return {
    clave: elegido.clave,
    tipo: elegido.tipo,
    clienteId: cliente.clienteId,
    telefono: cliente.telefono,
    parametros: parametrosDe(elegido.tipo, cliente, opciones.motivo),
  };
}

/**
 * Lo que hay que mandar en esta corrida. Reglas: nada antes de las 9 a. m.
 * ni desde las 9 p. m.; nada a quien pidió no recibir más; dos sin respuesta
 * pausan 30 días; promociones solo si no pidió en los últimos 3 días y como
 * máximo 2 por semana; un mensaje por persona al día.
 */
export function planificarEnvios(
  clientes: ClienteHistorial[],
  estados: Map<string, EstadoContacto>,
  ahora: Date,
  opciones: OpcionesPlan,
): EnvioPlanificado[] {
  const hora = horaLocal(ahora);
  if (hora < HORA_INICIO || hora >= HORA_LIMITE) return [];
  const vistos = new Set<string>();
  const plan: EnvioPlanificado[] = [];
  for (const cliente of clientes) {
    if (!cliente.telefono || vistos.has(cliente.telefono)) continue;
    const estado = estados.get(cliente.telefono) ?? ESTADO_VACIO;
    const envio = envioDeCliente(cliente, estado, ahora, opciones);
    if (!envio) continue;
    vistos.add(cliente.telefono);
    plan.push(envio);
  }
  return plan;
}

/** Cuerpo de la API de WhatsApp para mandar una plantilla. */
export function cuerpoPlantilla(
  tipo: TipoPlantilla,
  parametros: string[],
): Record<string, unknown> {
  const def = definicion(tipo);
  const components: Record<string, unknown>[] = [];
  if (parametros.length > 0) {
    components.push({
      type: 'body',
      parameters: parametros.map((text) => ({ type: 'text', text })),
    });
  }
  def.botones.forEach((payload, index) => {
    components.push({
      type: 'button',
      sub_type: 'quick_reply',
      index: String(index),
      parameters: [{ type: 'payload', payload }],
    });
  });
  return {
    type: 'template',
    template: { name: def.nombre, language: { code: 'es' }, components },
  };
}

export interface FilaConversacion {
  telefono: string | null;
  ultimaInteraccion: Date | null;
}

export interface FilaEnvio {
  telefono: string;
  clave: string;
  plantilla: string;
  fecha: Date;
}

function estadoNuevo(): EstadoContacto {
  return {
    sinPromociones: false,
    conversoConBot: false,
    ultimaInteraccion: null,
    envios: [],
  };
}

/** Junta conversaciones, bajas y envíos previos por teléfono (wa_id). */
export function construirEstados(
  conversaciones: FilaConversacion[],
  bajas: string[],
  envios: FilaEnvio[],
): Map<string, EstadoContacto> {
  const estados = new Map<string, EstadoContacto>();
  const de = (tel: string): EstadoContacto => {
    const existente = estados.get(tel);
    if (existente) return existente;
    const nuevo = estadoNuevo();
    estados.set(tel, nuevo);
    return nuevo;
  };
  for (const c of conversaciones) {
    if (!c.telefono) continue;
    const e = de(c.telefono);
    e.conversoConBot = true;
    if (
      c.ultimaInteraccion &&
      (!e.ultimaInteraccion || c.ultimaInteraccion > e.ultimaInteraccion)
    ) {
      e.ultimaInteraccion = c.ultimaInteraccion;
    }
  }
  for (const tel of bajas) de(tel).sinPromociones = true;
  const promocionales = new Set(
    [...PLANTILLAS.values()].filter((p) => p.promocional).map((p) => p.nombre),
  );
  for (const envio of envios) {
    de(envio.telefono).envios.push({
      clave: envio.clave,
      fecha: envio.fecha,
      promocional: promocionales.has(envio.plantilla),
    });
  }
  return estados;
}
