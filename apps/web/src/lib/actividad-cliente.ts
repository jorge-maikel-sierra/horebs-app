export type CategoriaActividad =
  | 'mensaje'
  | 'plantilla'
  | 'entrega'
  | 'pedido'
  | 'anuncio'
  | 'bot'
  | 'puntos'
  | 'meta';

export interface EventoActividad {
  id: string;
  ocurrio_en: string;
  categoria: CategoriaActividad;
  direccion: 'entrante' | 'saliente' | 'interno';
  autor: 'cliente' | 'bot' | 'persona' | 'sistema';
  canal: string;
  titulo: string;
  detalle: string | null;
  estado: string | null;
  referencia_id: string | null;
}

export interface ActividadCliente {
  eventos: EventoActividad[];
  siguiente: string | null;
  conversaciones: {
    id: string;
    canal: string;
    estado: string;
    ultima_interaccion: string;
  }[];
  anuncios: {
    anuncio_id: string | null;
    fuente: string | null;
    titulo: string | null;
    capturado_en: string;
    via: 'conversacion' | 'pedido';
  }[];
  sin_promociones: boolean;
}

export type FiltroActividad = 'todo' | 'chats' | 'envios' | 'pedidos' | 'anuncios';

export const FILTROS_ACTIVIDAD: { valor: FiltroActividad; texto: string }[] = [
  { valor: 'todo', texto: 'Todo' },
  { valor: 'chats', texto: 'Chats' },
  { valor: 'envios', texto: 'Envíos' },
  { valor: 'pedidos', texto: 'Pedidos' },
  { valor: 'anuncios', texto: 'Anuncios' },
];

const POR_FILTRO: Record<FiltroActividad, CategoriaActividad[] | null> = {
  todo: null,
  chats: ['mensaje'],
  // Todo lo que el negocio le manda sin que él lo pida: plantillas y avisos del bot.
  envios: ['plantilla', 'entrega', 'bot'],
  pedidos: ['pedido', 'puntos', 'meta'],
  anuncios: ['anuncio'],
};

export function filtrarActividad(
  eventos: EventoActividad[],
  filtro: FiltroActividad,
): EventoActividad[] {
  const categorias = POR_FILTRO[filtro];
  return categorias ? eventos.filter((e) => categorias.includes(e.categoria)) : eventos;
}

export const CANAL_ETIQUETA: Record<string, string> = {
  whatsapp: 'WhatsApp',
  whatsapp_bot: 'WhatsApp',
  messenger: 'Messenger',
  instagram: 'Instagram',
  web: 'Web',
  caja: 'Caja',
  meta: 'Meta',
  sistema: 'Sistema',
};

export function etiquetaCanal(canal: string): string {
  return CANAL_ETIQUETA[canal] ?? canal;
}

const ESTADO_ENVIO: Record<string, string> = {
  enviado: 'Enviado',
  entregado: 'Entregado',
  leido: 'Leído',
  fallido: 'Falló',
  error: 'Falló',
};

export function etiquetaEstado(estado: string): string {
  return ESTADO_ENVIO[estado] ?? estado.replace(/_/g, ' ');
}

export function esFallo(estado: string | null): boolean {
  return estado === 'fallido' || estado === 'error';
}

/** Día en Bogotá (AAAA-MM-DD) para agrupar la línea de tiempo sin correrse de día de noche. */
const DIA_BOGOTA = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' });

export function diaBogota(iso: string): string {
  return DIA_BOGOTA.format(new Date(iso));
}

export function agruparPorDia(
  eventos: EventoActividad[],
): { dia: string; eventos: EventoActividad[] }[] {
  const grupos: { dia: string; eventos: EventoActividad[] }[] = [];
  for (const e of eventos) {
    const dia = diaBogota(e.ocurrio_en);
    const ultimo = grupos.at(-1);
    if (ultimo && ultimo.dia === dia) ultimo.eventos.push(e);
    else grupos.push({ dia, eventos: [e] });
  }
  return grupos;
}
