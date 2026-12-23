'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useSession } from '@/lib/use-session';
import { adminFetch } from '@/lib/admin-fetch';
import { formatFecha, formatHora } from '@/lib/formato';
import Aviso from '@/components/tienda/Aviso';
import Campo from '@/components/tienda/Campo';
import FotoPerfil from '@/components/tienda/FotoPerfil';
import { BOTON_SECUNDARIO, BOTON_TEXTO, ENLACE, TARJETA } from '@/components/tienda/estilos';
import { leerErrorApi } from '@/lib/error-api';

type Comentario = {
  id: string;
  usuario_id: string;
  autor_nombre: string;
  contenido: string;
  created_at: string;
};

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

export default function BlogComentarios({ slug }: { slug: string }) {
  const { cargando: cargandoSesion, session } = useSession();
  const [comentarios, setComentarios] = useState<Comentario[]>([]);
  const [cargando, setCargando] = useState(true);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let activo = true;
    setCargando(true);
    fetch(`${API_URL}/blog/posts/${slug}/comentarios`)
      .then((r) => r.json())
      .then((data) => {
        if (activo) setComentarios(data);
      })
      .catch(() => {
        if (activo) setComentarios([]);
      })
      .finally(() => {
        if (activo) setCargando(false);
      });
    return () => {
      activo = false;
    };
  }, [slug]);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!texto.trim()) return;

    setEnviando(true);
    try {
      const res = await adminFetch(`/blog/posts/${slug}/comentarios`, {
        method: 'POST',
        body: JSON.stringify({ contenido: texto.trim() }),
      });
      if (!res.ok) {
        throw new Error(
          await leerErrorApi(res, 'No se pudo publicar el comentario.'),
        );
      }
      const nuevo = await res.json();
      setComentarios((prev) => [...prev, nuevo]);
      setTexto('');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo publicar el comentario.',
      );
    } finally {
      setEnviando(false);
    }
  }

  async function borrar(id: string) {
    const anteriores = comentarios;
    setComentarios((prev) => prev.filter((c) => c.id !== id));
    try {
      const res = await adminFetch(`/blog/comentarios/${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error();
    } catch {
      setComentarios(anteriores);
    }
  }

  return (
    <section aria-labelledby="titulo-comentarios">
      <h2 id="titulo-comentarios" className="text-titulo-hoja">
        Comentarios{comentarios.length > 0 && ` (${comentarios.length})`}
      </h2>

      {!cargandoSesion &&
        (session ? (
          <form onSubmit={enviar} className="mt-3 space-y-3">
            <Campo
              id="comentario"
              etiqueta="Tu comentario"
              multilinea
              maxLength={2000}
              value={texto}
              onChange={setTexto}
            />
            {error && <Aviso tono="peligro">{error}</Aviso>}
            <button
              type="submit"
              disabled={enviando || !texto.trim()}
              className={BOTON_SECUNDARIO}
            >
              {enviando ? 'Publicando…' : 'Publicar'}
            </button>
          </form>
        ) : (
          <p className="mt-2 text-tinta-2">
            <Link href="/cuenta" className={ENLACE}>
              Inicia sesión
            </Link>{' '}
            para dejar un comentario.
          </p>
        ))}

      <div className="mt-4">
        {cargando ? (
          <div className="esqueleto h-24 rounded-tarjeta" />
        ) : comentarios.length === 0 ? (
          <p className="text-tinta-2">Todavía no hay comentarios.</p>
        ) : (
          <ul className="space-y-3">
            {comentarios.map((c) => (
              <li key={c.id} className={`${TARJETA} flex items-start gap-3 p-4`}>
                <FotoPerfil nombre={c.autor_nombre} correo="" className="size-10" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-titular">{c.autor_nombre}</p>
                      <p className="text-nota text-tinta-2">
                        {formatFecha(c.created_at)}, {formatHora(c.created_at)}
                      </p>
                    </div>
                    {session?.user.id === c.usuario_id && (
                      <button
                        type="button"
                        onClick={() => borrar(c.id)}
                        className={`${BOTON_TEXTO} -mt-2 -mr-2`}
                      >
                        Borrar
                      </button>
                    )}
                  </div>
                  <p className="mt-2 wrap-anywhere whitespace-pre-wrap">{c.contenido}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
