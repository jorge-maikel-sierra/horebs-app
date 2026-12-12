'use client';

import { useState, type FormEvent } from 'react';
import ModalBase from '@/components/ModalBase';
import { ANILLO } from './estilos';
import type { RespuestaRapida } from './tipos';
import type { Rapidas } from './use-respuestas-rapidas';

const CAMPO = `w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-[15px] text-zinc-900 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50 ${ANILLO}`;
const VACIA = { id: null as string | null, atajo: '', texto: '' };

export default function GestorRespuestas({
  rapidas,
  onCerrar,
}: {
  rapidas: Rapidas;
  onCerrar: () => void;
}) {
  const [borrador, setBorrador] = useState(VACIA);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setGuardando(true);
    const { id, atajo, texto } = borrador;
    const fallo = await rapidas.cambiar(id ? 'PATCH' : 'POST', id, {
      atajo,
      texto,
    });
    setGuardando(false);
    setError(fallo);
    if (!fallo) setBorrador(VACIA);
  }

  async function borrar(r: RespuestaRapida) {
    if (!window.confirm(`¿Borrar la respuesta /${r.atajo}?`)) return;
    setError(await rapidas.cambiar('DELETE', r.id));
    if (borrador.id === r.id) setBorrador(VACIA);
  }

  return (
    <ModalBase titulo="Respuestas rápidas" cerrarConFondo={false} onCerrar={onCerrar}>
      <form onSubmit={guardar} className="space-y-3">
        <label className="block text-sm font-semibold text-zinc-900 dark:text-zinc-50">
          Atajo
          <input
            value={borrador.atajo}
            maxLength={31}
            required
            onChange={(e) => setBorrador({ ...borrador, atajo: e.target.value })}
            placeholder="horario"
            className={`mt-1 font-normal ${CAMPO}`}
          />
        </label>
        <label className="block text-sm font-semibold text-zinc-900 dark:text-zinc-50">
          Mensaje
          <textarea
            value={borrador.texto}
            maxLength={4000}
            required
            rows={3}
            onChange={(e) => setBorrador({ ...borrador, texto: e.target.value })}
            className={`mt-1 font-normal ${CAMPO}`}
          />
        </label>
        {error && (
          <p role="alert" className="text-sm text-red-700 dark:text-red-400">
            {error}
          </p>
        )}
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={guardando}
            className={`btn-gradient btn-press min-h-11 rounded-xl px-5 text-sm font-semibold text-white disabled:opacity-60 ${ANILLO}`}
          >
            {guardando ? 'Guardando…' : borrador.id ? 'Guardar cambios' : 'Agregar'}
          </button>
          {borrador.id && (
            <button
              type="button"
              onClick={() => setBorrador(VACIA)}
              className={`min-h-11 rounded-xl px-3 text-sm font-semibold text-zinc-700 underline dark:text-zinc-300 ${ANILLO}`}
            >
              Cancelar edición
            </button>
          )}
        </div>
      </form>
      <ul className="mt-5 divide-y divide-zinc-200 dark:divide-zinc-800">
        {rapidas.respuestas.map((r) => (
          <li key={r.id} className="flex items-start gap-3 py-3">
            <div className="min-w-0 flex-1">
              <p className="font-mono text-sm font-semibold text-[var(--accent-ink)]">
                /{r.atajo}
              </p>
              <p className="text-sm break-words whitespace-pre-wrap text-zinc-700 dark:text-zinc-300">
                {r.texto}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBorrador(r)}
              className={`min-h-10 px-2 text-sm font-semibold text-zinc-700 underline dark:text-zinc-300 ${ANILLO}`}
            >
              Editar
            </button>
            <button
              type="button"
              onClick={() => borrar(r)}
              className={`min-h-10 px-2 text-sm font-semibold text-red-700 underline dark:text-red-400 ${ANILLO}`}
            >
              Borrar
            </button>
          </li>
        ))}
      </ul>
    </ModalBase>
  );
}
