'use client';

import { useCallback, useEffect, useState } from 'react';
import CargandoSkeleton from '@/components/CargandoSkeleton';
import TarjetaPublicacion from '@/components/comentarios/TarjetaPublicacion';
import { adminFetch } from '@/lib/admin-fetch';
import type { Publicacion } from '@/lib/comentarios';
import { leerErrorApi } from '@/lib/error-api';

export default function ComentariosPage() {
  const [publicaciones, setPublicaciones] = useState<Publicacion[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      const res = await adminFetch('/admin/comentarios');
      if (!res.ok) throw new Error(await leerErrorApi(res, 'No se pudieron cargar los comentarios.'));
      setPublicaciones((await res.json()) as Publicacion[]);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar los comentarios.');
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => void cargar(), 0);
    return () => clearTimeout(id);
  }, [cargar]);

  return (
    <div className="mx-auto max-w-3xl p-4 sm:p-6 lg:p-8">
      <header>
        <h1 className="text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          Comentarios de Instagram
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-zinc-700 dark:text-zinc-300">
          Las últimas publicaciones con sus comentarios. Puedes comentar, responder en público,
          ocultar o eliminar. Instagram no permite editar un comentario ya publicado.
        </p>
      </header>

      {error && (
        <p role="alert" className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-400">
          {error}
        </p>
      )}

      {!publicaciones ? (
        error ? null : <CargandoSkeleton filas={4} />
      ) : publicaciones.length === 0 ? (
        <p className="mt-6 text-sm text-zinc-600 dark:text-zinc-400">No hay publicaciones.</p>
      ) : (
        <ul className="mt-6 divide-y divide-zinc-200 overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-950">
          {publicaciones.map((p) => (
            <TarjetaPublicacion key={p.id} publicacion={p} onCambio={() => void cargar()} />
          ))}
        </ul>
      )}
    </div>
  );
}
