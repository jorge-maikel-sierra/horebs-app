import type {
  ComentarioDto,
  ComentarioGraph,
  PublicacionDto,
  PublicacionGraph,
  RespuestaComentarioDto,
} from './comentarios-instagram.tipos';

/** Campos que se piden a Graph: publicaciones recientes con comentarios y respuestas. */
export const CAMPOS_PUBLICACIONES =
  'id,caption,permalink,media_url,thumbnail_url,timestamp,' +
  'comments.limit(25){id,text,username,timestamp,hidden,' +
  'replies{id,text,username,timestamp,hidden}}';

function mapearRespuesta(c: ComentarioGraph): RespuestaComentarioDto {
  return {
    id: c.id,
    texto: c.text ?? '',
    usuario: c.username ?? null,
    fecha: c.timestamp ?? null,
    oculto: c.hidden === true,
  };
}

function mapearComentario(c: ComentarioGraph): ComentarioDto {
  return {
    ...mapearRespuesta(c),
    respuestas: (c.replies?.data ?? []).map(mapearRespuesta),
  };
}

/** Pasa lo que devuelve Graph a la forma del API (español, sin campos que no se usan). */
export function mapearPublicaciones(
  filas: PublicacionGraph[],
): PublicacionDto[] {
  return filas.map((p) => ({
    id: p.id,
    descripcion: p.caption ?? null,
    enlace: p.permalink ?? null,
    imagen: p.thumbnail_url ?? p.media_url ?? null,
    fecha: p.timestamp ?? null,
    comentarios: (p.comments?.data ?? []).map(mapearComentario),
  }));
}
