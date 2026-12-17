'use client';

import { useState, type FormEvent } from 'react';
import ModalBase from '@/components/ModalBase';
import { BOTON_PRINCIPAL, BOTON_TEXTO, CAMPO } from '@/components/formulario/estilos';
import type { RespuestaRapida } from './tipos';
import type { Rapidas } from './use-respuestas-rapidas';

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
        <label className="block text-nota text-tinta">
          Atajo
          <input
            value={borrador.atajo}
            maxLength={31}
            required
            onChange={(e) => setBorrador({ ...borrador, atajo: e.target.value })}
            placeholder="horario"
            className={`mt-1.5 ${CAMPO}`}
          />
        </label>
        <label className="block text-nota text-tinta">
          Mensaje
          <textarea
            value={borrador.texto}
            maxLength={4000}
            required
            rows={3}
            onChange={(e) => setBorrador({ ...borrador, texto: e.target.value })}
            className={`mt-1.5 ${CAMPO}`}
          />
        </label>
        {error && (
          <p role="alert" className="text-apoyo text-peligro">
            {error}
          </p>
        )}
        <div className="flex gap-2">
          <button
            type="submit"
            disabled={guardando}
            className={BOTON_PRINCIPAL}
          >
            {guardando ? 'Guardando…' : borrador.id ? 'Guardar cambios' : 'Agregar'}
          </button>
          {borrador.id && (
            <button
              type="button"
              onClick={() => setBorrador(VACIA)}
              className={BOTON_TEXTO}
            >
              Cancelar edición
            </button>
          )}
        </div>
      </form>
      <ul className="mt-5 divide-y divide-linea">
        {rapidas.respuestas.map((r) => (
          <li key={r.id} className="flex items-start gap-1 py-3">
            <div className="min-w-0 flex-1">
              <p className="text-apoyo font-semibold text-acento-tinta">
                /{r.atajo}
              </p>
              <p className="text-apoyo break-words whitespace-pre-wrap text-tinta">
                {r.texto}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setBorrador(r)}
              className={BOTON_TEXTO}
            >
              Editar
            </button>
            <button
              type="button"
              onClick={() => borrar(r)}
              className={`${BOTON_TEXTO} !text-peligro`}
            >
              Borrar
            </button>
          </li>
        ))}
      </ul>
    </ModalBase>
  );
}
