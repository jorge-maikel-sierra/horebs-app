'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSession } from '@/lib/use-session';
import { adminFetch } from '@/lib/admin-fetch';
import Icono from '@/components/tienda/Icono';
import { ENLACE } from '@/components/tienda/estilos';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

export default function BlogLikeButton({ slug }: { slug: string }) {
  const { cargando: cargandoSesion, session } = useSession();
  const [total, setTotal] = useState<number | null>(null);
  const [meGusta, setMeGusta] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [mostrarAviso, setMostrarAviso] = useState(false);

  useEffect(() => {
    fetch(`${API_URL}/blog/posts/${slug}/likes`)
      .then((r) => r.json())
      .then((d) => setTotal(d.total))
      .catch(() => setTotal(0));
  }, [slug]);

  useEffect(() => {
    if (!session) {
      setMeGusta(false);
      return;
    }
    adminFetch(`/blog/posts/${slug}/likes/yo`)
      .then((r) => (r.ok ? r.json() : { meGusta: false }))
      .then((d) => setMeGusta(!!d.meGusta))
      .catch(() => {});
  }, [slug, session]);

  async function toggle() {
    if (!session) {
      setMostrarAviso(true);
      return;
    }
    setEnviando(true);
    const totalAnterior = total;
    const meGustaAnterior = meGusta;
    setMeGusta(!meGusta);
    setTotal((t) => (t ?? 0) + (meGusta ? -1 : 1));

    try {
      const res = await adminFetch(`/blog/posts/${slug}/likes/yo`, {
        method: meGustaAnterior ? 'DELETE' : 'PUT',
      });
      if (!res.ok) throw new Error();
      const data = await res.json();
      setTotal(data.total);
      setMeGusta(data.meGusta);
    } catch {
      setTotal(totalAnterior);
      setMeGusta(meGustaAnterior);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={toggle}
        disabled={enviando || cargandoSesion}
        aria-pressed={meGusta}
        className={`presionable flex min-h-11 items-center gap-2 rounded-full px-4 text-apoyo font-semibold disabled:opacity-60 ${
          meGusta ? 'bg-acento-suave text-acento-tinta' : 'bg-relleno'
        }`}
      >
        <Icono nombre="corazon" tamano={20} relleno={meGusta} />
        Me gusta
        {total !== null && <span className="tabular-nums">{total}</span>}
      </button>
      {mostrarAviso && !session && (
        <p role="status" className="mt-2 text-nota text-tinta-2">
          <Link href="/cuenta" className={ENLACE}>
            Inicia sesión
          </Link>{' '}
          para dar me gusta.
        </p>
      )}
    </div>
  );
}
