import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';

export type RespuestaComentario = {
  id: string;
  texto: string;
  usuario: string | null;
  fecha: string | null;
  oculto: boolean;
};

export type Comentario = RespuestaComentario & { respuestas: RespuestaComentario[] };

export type Publicacion = {
  id: string;
  descripcion: string | null;
  enlace: string | null;
  imagen: string | null;
  fecha: string | null;
  comentarios: Comentario[];
};

/** Hace la llamada y devuelve el motivo del fallo, o null si salió bien. */
export async function accionComentarios(
  ruta: string,
  init: { method: 'POST' | 'PATCH' | 'DELETE'; body?: unknown },
  mensajePorDefecto: string,
): Promise<string | null> {
  try {
    const res = await adminFetch(ruta, {
      method: init.method,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
    return res.ok ? null : await leerErrorApi(res, mensajePorDefecto);
  } catch {
    return mensajePorDefecto;
  }
}
