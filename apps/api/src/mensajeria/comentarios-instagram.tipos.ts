/** Forma que devuelve Graph para un comentario de Instagram. */
export interface ComentarioGraph {
  id: string;
  text?: string;
  username?: string;
  timestamp?: string;
  hidden?: boolean;
  replies?: { data?: ComentarioGraph[] };
}

/** Forma que devuelve Graph para una publicación con sus comentarios. */
export interface PublicacionGraph {
  id: string;
  caption?: string;
  permalink?: string;
  media_url?: string;
  thumbnail_url?: string;
  timestamp?: string;
  comments?: { data?: ComentarioGraph[] };
}

export interface RespuestaComentarioDto {
  id: string;
  texto: string;
  usuario: string | null;
  fecha: string | null;
  oculto: boolean;
}

export interface ComentarioDto extends RespuestaComentarioDto {
  respuestas: RespuestaComentarioDto[];
}

export interface PublicacionDto {
  id: string;
  descripcion: string | null;
  enlace: string | null;
  imagen: string | null;
  fecha: string | null;
  comentarios: ComentarioDto[];
}

export interface ResultadoComentarioDto {
  id: string;
  oculto?: boolean;
}
