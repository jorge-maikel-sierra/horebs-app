import { formatearPesos } from './actividad-formato';
import type {
  AnuncioActividadDto,
  AutorActividad,
  EventoActividadDto,
  FilaConversacionActividad,
  FilaEventoMetaActividad,
  FilaLogActividad,
  FilaMensajeActividad,
  FilaPedidoActividad,
  FilaPlantillaActividad,
  FilaPuntosActividad,
} from './actividad.tipos';

const PREFIJO_PAIS = '57';
const LARGO_CELULAR = 10;
const LARGO_VISTA_PREVIA = 400;
const LIMITE_POR_DEFECTO = 50;
const LIMITE_MAXIMO = 200;

/** Formas en que el mismo celular aparece en la base: 10 dígitos (clientes) o con 57 (Meta). */
export function variantesTelefono(telefono: string | null): string[] {
  const digitos = (telefono ?? '').replace(/\D/g, '');
  if (!digitos) return [];
  const local =
    digitos.length > LARGO_CELULAR && digitos.startsWith(PREFIJO_PAIS)
      ? digitos.slice(PREFIJO_PAIS.length)
      : digitos;
  return [local, `${PREFIJO_PAIS}${local}`];
}

export function limiteActividad(limit: number | undefined): number {
  if (!limit || limit < 1) return LIMITE_POR_DEFECTO;
  return Math.min(limit, LIMITE_MAXIMO);
}

function datosDeMensaje(direccion: FilaMensajeActividad['direccion']): {
  autor: AutorActividad;
  titulo: string;
} {
  switch (direccion) {
    case 'entrante':
      return { autor: 'cliente', titulo: 'Mensaje del cliente' };
    case 'saliente_bot':
      return { autor: 'bot', titulo: 'Respuesta del bot' };
    default:
      return { autor: 'persona', titulo: 'Respuesta del equipo' };
  }
}

export function mensajeAEvento(
  fila: FilaMensajeActividad,
  canal: string,
  estado: string | null = null,
): EventoActividadDto {
  const adjunto = fila.media_tipo ? `[${fila.media_tipo}] ` : '';
  return {
    id: `msg:${fila.id}`,
    ocurrio_en: fila.created_at,
    categoria: 'mensaje',
    direccion: fila.direccion === 'entrante' ? 'entrante' : 'saliente',
    ...datosDeMensaje(fila.direccion),
    canal,
    detalle: `${adjunto}${fila.texto ?? ''}`.slice(0, LARGO_VISTA_PREVIA),
    estado,
    referencia_id: null,
  };
}

/** Lo más avanzado que se sabe de una plantilla de WhatsApp: leída > entregada > enviada > fallida. */
export function estadoPlantilla(fila: FilaPlantillaActividad): string {
  if (fila.leido_en) return 'leido';
  if (fila.entregado_en) return 'entregado';
  return fila.estado;
}

export function plantillaAEvento(
  fila: FilaPlantillaActividad,
): EventoActividadDto {
  return {
    id: `plantilla:${fila.id}`,
    ocurrio_en: fila.enviado_en,
    categoria: 'plantilla',
    direccion: 'saliente',
    autor: 'sistema',
    canal: 'whatsapp',
    titulo: `Plantilla de WhatsApp: ${fila.plantilla}`,
    detalle: fila.fallo_detalle ?? fila.error,
    estado: estadoPlantilla(fila),
    referencia_id: null,
  };
}

function evento(
  base: Pick<EventoActividadDto, 'id' | 'ocurrio_en' | 'titulo'> &
    Partial<EventoActividadDto>,
): EventoActividadDto {
  return {
    categoria: 'pedido',
    direccion: 'interno',
    autor: 'sistema',
    canal: 'sistema',
    detalle: null,
    estado: null,
    referencia_id: null,
    ...base,
  };
}

const TIPO_COBRO = new Map([
  ['marketing', 'marketing'],
  ['utility', 'utilidad'],
  ['authentication', 'autenticación'],
  ['service', 'servicio'],
]);

/** Ciclo de vida de un mensaje saliente según Meta; su texto ya está en el chat. */
export function logAEvento(fila: FilaLogActividad): EventoActividadDto {
  const cobro = fila.categoria
    ? `Tipo de conversación: ${TIPO_COBRO.get(fila.categoria) ?? fila.categoria}`
    : null;
  return evento({
    id: `entrega:${fila.id}`,
    ocurrio_en: fila.created_at,
    titulo: 'Mensaje de WhatsApp enviado',
    categoria: 'entrega',
    direccion: 'saliente',
    canal: 'whatsapp',
    estado: fila.estado,
    detalle: fila.fallo_detalle ?? cobro,
  });
}

function eventosDeHitosPedido(
  fila: FilaPedidoActividad,
  comun: Pick<EventoActividadDto, 'canal' | 'referencia_id'>,
): EventoActividadDto[] {
  const eventos: EventoActividadDto[] = [];
  if (fila.pagado_en) {
    eventos.push(
      evento({
        ...comun,
        id: `pedido-pago:${fila.id}`,
        ocurrio_en: fila.pagado_en,
        titulo: 'Pago confirmado',
        estado: fila.pago_estado,
      }),
    );
  }
  if (fila.comprobante_recibido_en) {
    eventos.push(
      evento({
        ...comun,
        id: `pedido-comprobante:${fila.id}`,
        ocurrio_en: fila.comprobante_recibido_en,
        titulo: 'Comprobante de transferencia recibido',
        autor: 'cliente',
        direccion: 'entrante',
      }),
    );
  }
  if (fila.recompra_enviada_en) {
    eventos.push(
      evento({
        ...comun,
        id: `pedido-recompra:${fila.id}`,
        ocurrio_en: fila.recompra_enviada_en,
        titulo: 'Invitación a repetir el pedido',
        categoria: 'bot',
        direccion: 'saliente',
        canal: 'whatsapp',
      }),
    );
  }
  return eventos;
}

export function pedidoAEventos(
  fila: FilaPedidoActividad,
): EventoActividadDto[] {
  const comun = { canal: fila.canal, referencia_id: fila.id };
  return [
    evento({
      ...comun,
      id: `pedido:${fila.id}`,
      ocurrio_en: fila.created_at,
      titulo: `Pedido por ${formatearPesos(fila.total)}`,
      autor: 'cliente',
      estado: fila.estado,
    }),
    ...eventosDeHitosPedido(fila, comun),
  ];
}

export function anuncioDePedido(
  fila: FilaPedidoActividad,
): AnuncioActividadDto | null {
  if (!fila.origen_anuncio_id && !fila.origen_fuente) return null;
  return {
    anuncio_id: fila.origen_anuncio_id,
    fuente: fila.origen_fuente,
    titulo: fila.origen_ref,
    capturado_en: fila.created_at,
    via: 'pedido',
  };
}

export function anuncioDeConversacion(
  fila: FilaConversacionActividad,
): AnuncioActividadDto | null {
  if (!fila.origen_capturado_en) return null;
  return {
    anuncio_id: fila.origen_anuncio_id,
    fuente: fila.origen_fuente,
    titulo: fila.origen_titulo,
    capturado_en: fila.origen_capturado_en,
    via: 'conversacion',
  };
}

function hito(
  fila: FilaConversacionActividad,
  clave: string,
  datos: Pick<EventoActividadDto, 'ocurrio_en' | 'titulo'> &
    Partial<EventoActividadDto>,
): EventoActividadDto {
  return evento({
    id: `conv-${clave}:${fila.id}`,
    categoria: 'bot',
    canal: fila.canal,
    ...datos,
  });
}

export function conversacionAEventos(
  fila: FilaConversacionActividad,
): EventoActividadDto[] {
  const eventos: EventoActividadDto[] = [];
  const anuncio = anuncioDeConversacion(fila);
  if (anuncio) {
    eventos.push(
      hito(fila, 'anuncio', {
        ocurrio_en: anuncio.capturado_en,
        titulo: `Llegó desde un anuncio${anuncio.titulo ? `: ${anuncio.titulo}` : ''}`,
        categoria: 'anuncio',
        direccion: 'entrante',
        autor: 'cliente',
        detalle: anuncio.anuncio_id ? `Anuncio ${anuncio.anuncio_id}` : null,
      }),
    );
  }
  if (fila.derivado_en) {
    eventos.push(
      hito(fila, 'derivado', {
        ocurrio_en: fila.derivado_en,
        titulo: 'Chat pasado a una persona',
      }),
    );
  }
  if (fila.seguimiento_enviado_en) {
    eventos.push(
      hito(fila, 'seguimiento', {
        ocurrio_en: fila.seguimiento_enviado_en,
        titulo: 'Seguimiento por conversación abandonada',
        direccion: 'saliente',
        detalle: fila.seguimiento_etapa,
      }),
    );
  }
  return eventos;
}

export function puntosAEvento(fila: FilaPuntosActividad): EventoActividadDto {
  const signo = fila.puntos > 0 ? '+' : '';
  return evento({
    id: `puntos:${fila.id}`,
    ocurrio_en: fila.created_at,
    titulo: `Puntos ${signo}${fila.puntos} (${fila.tipo})`,
    categoria: 'puntos',
    detalle: fila.motivo,
  });
}

export function eventoMetaAEvento(
  fila: FilaEventoMetaActividad,
): EventoActividadDto {
  return evento({
    id: `meta:${fila.evento}:${fila.referencia_id}`,
    ocurrio_en: fila.enviado_en,
    titulo: `Evento enviado a Meta: ${fila.evento}`,
    categoria: 'meta',
    canal: 'meta',
    referencia_id: fila.referencia_id,
  });
}

/** Más reciente primero; en empate, por id para que el orden no cambie entre páginas. */
export function ordenarEventos(
  eventos: EventoActividadDto[],
): EventoActividadDto[] {
  return [...eventos].sort(
    (a, b) =>
      Date.parse(b.ocurrio_en) - Date.parse(a.ocurrio_en) ||
      a.id.localeCompare(b.id),
  );
}

export function paginarEventos(
  eventos: EventoActividadDto[],
  limite: number,
  antes: string | undefined,
): { eventos: EventoActividadDto[]; siguiente: string | null } {
  const tope = antes ? Date.parse(antes) : Infinity;
  const vigentes = ordenarEventos(eventos).filter(
    (e) => Date.parse(e.ocurrio_en) < tope,
  );
  const pagina = vigentes.slice(0, limite);
  const hayMas = vigentes.length > limite;
  return {
    eventos: pagina,
    siguiente: hayMas ? (pagina.at(-1)?.ocurrio_en ?? null) : null,
  };
}

/** Un anuncio visto en el chat y luego en el pedido es el mismo: queda el más antiguo. */
export function unirAnuncios(
  anuncios: AnuncioActividadDto[],
): AnuncioActividadDto[] {
  const vistos = new Map<string, AnuncioActividadDto>();
  for (const a of [...anuncios].sort(
    (x, y) => Date.parse(x.capturado_en) - Date.parse(y.capturado_en),
  )) {
    const clave = a.anuncio_id ?? `${a.fuente}:${a.titulo}`;
    if (!vistos.has(clave)) vistos.set(clave, a);
  }
  return [...vistos.values()];
}
