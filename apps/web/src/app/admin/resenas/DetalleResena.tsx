'use client';

import { useState } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';
import { formatFecha } from '@/lib/formato';
import { ETIQUETA_ESTADO, type Resena } from './tipos';

const ANILLO =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ink)]';

export default function DetalleResena({
  r,
  onVolver,
  onResuelta,
  onCambio,
}: {
  r: Resena;
  onVolver: () => void;
  /** Se publicó o se descartó: la bandeja pasa a la siguiente. */
  onResuelta: () => void;
  /** Se actualizó una respuesta ya publicada: solo recarga. */
  onCambio: () => void;
}) {
  const [texto, setTexto] = useState(r.respuesta ?? '');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const editable = r.estado !== 'descartada';

  async function enviar(estado: 'respondida' | 'descartada') {
    setEnviando(true);
    setError(null);
    try {
      const res = await adminFetch(`/admin/resenas/${r.id}`, {
        method: 'PATCH',
        body: JSON.stringify(estado === 'respondida' ? { estado, respuesta: texto } : { estado }),
      });
      if (!res.ok) throw new Error(await leerErrorApi(res, 'No se pudo guardar.'));
      if (r.estado === 'respondida') onCambio();
      else onResuelta();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <article className="flex flex-1 flex-col p-4 sm:p-5">
      <button
        type="button"
        onClick={onVolver}
        className={`mb-3 inline-flex min-h-11 items-center gap-1 self-start rounded-lg text-sm font-semibold text-[color:var(--pos-primario)] lg:hidden ${ANILLO}`}
      >
        <span aria-hidden="true">←</span> Reseñas
      </button>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span aria-label={`${r.estrellas} de 5 estrellas`} className="text-lg text-brand-orange">
          {'★'.repeat(r.estrellas)}
          <span className="text-zinc-300 dark:text-zinc-700">{'★'.repeat(5 - r.estrellas)}</span>
        </span>
        <h2 className="text-base font-semibold">{r.autor ?? 'Anónimo'}</h2>
        <p className="text-xs text-[color:var(--pos-secundario)]">{formatFecha(r.creada_en)}</p>
        <span className="ml-auto rounded-full bg-[color:var(--pos-skeleton)] px-2 py-0.5 text-xs font-medium text-[color:var(--pos-secundario)]">
          {ETIQUETA_ESTADO[r.estado]}
        </span>
      </div>
      <p className="mt-3 rounded-xl bg-[color:var(--pos-fondo)] p-3 text-sm leading-relaxed">
        {r.comentario ?? <em className="text-[color:var(--pos-secundario)]">Sin comentario</em>}
      </p>
      {editable && (
        <label className="mt-4 block">
          <span className="text-xs font-semibold tracking-wide text-[color:var(--pos-secundario)] uppercase">
            Respuesta pública
          </span>
          <textarea
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            rows={5}
            maxLength={3000}
            className={`mt-1 w-full rounded-lg border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] p-3 text-sm ${ANILLO}`}
          />
        </label>
      )}
      {r.error && r.estado === 'error' && (
        <p className="mt-1 text-xs text-[color:var(--pos-error)]">{r.error}</p>
      )}
      {editable && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void enviar('respondida')}
            disabled={enviando || !texto.trim()}
            className={`min-h-11 rounded-lg bg-[color:var(--pos-primario)] px-4 text-sm font-semibold text-white hover:bg-[color:var(--pos-primario-hover)] disabled:bg-[color:var(--pos-desactivado)] ${ANILLO}`}
          >
            {enviando ? 'Publicando…' : r.estado === 'respondida' ? 'Actualizar en Google' : 'Publicar en Google'}
          </button>
          {r.estado !== 'respondida' && (
            <button
              type="button"
              onClick={() => void enviar('descartada')}
              disabled={enviando}
              className={`min-h-11 rounded-lg border border-[color:var(--pos-borde)] px-4 text-sm font-medium text-[color:var(--pos-secundario)] disabled:opacity-40 ${ANILLO}`}
            >
              No responder
            </button>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="mt-2 text-xs text-[color:var(--pos-error)]">
          {error}
        </p>
      )}
    </article>
  );
}
