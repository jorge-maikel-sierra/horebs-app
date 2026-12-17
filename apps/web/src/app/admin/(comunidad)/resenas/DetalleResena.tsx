'use client';

import { useState } from 'react';
import {
  BOTON_PRINCIPAL,
  BOTON_SECUNDARIO,
  BOTON_TEXTO,
  claseCampo,
} from '@/components/formulario/estilos';
import Icono from '@/components/tienda/Icono';
import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';
import { formatFecha } from '@/lib/formato';
import { ETIQUETA_ESTADO, type Resena } from './tipos';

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
        className={`${BOTON_TEXTO} mb-2 -ml-3 self-start lg:hidden`}
      >
        <Icono nombre="atras" tamano={20} /> Reseñas
      </button>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span aria-label={`${r.estrellas} de 5 estrellas`} className="text-lg text-acento-tinta">
          {'★'.repeat(r.estrellas)}
          <span className="text-linea-control">{'★'.repeat(5 - r.estrellas)}</span>
        </span>
        <h2 className="text-titular">{r.autor ?? 'Anónimo'}</h2>
        <p className="text-nota text-tinta-2">{formatFecha(r.creada_en)}</p>
        <span className="ml-auto rounded-full bg-relleno px-2 py-0.5 text-nota font-medium text-tinta-2">
          {ETIQUETA_ESTADO[r.estado]}
        </span>
      </div>
      <p className="mt-3 text-cuerpo">
        {r.comentario ?? <em className="text-tinta-2">Sin comentario</em>}
      </p>
      {editable && (
        <label className="mt-4 block">
          <span className="text-nota">
            Respuesta pública
          </span>
          <textarea
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            rows={5}
            maxLength={3000}
            className={claseCampo(false)}
          />
        </label>
      )}
      {r.error && r.estado === 'error' && (
        <p className="mt-1 text-nota text-peligro">{r.error}</p>
      )}
      {editable && (
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void enviar('respondida')}
            disabled={enviando || !texto.trim()}
            className={BOTON_PRINCIPAL}
          >
            {enviando ? 'Publicando…' : r.estado === 'respondida' ? 'Actualizar en Google' : 'Publicar en Google'}
          </button>
          {r.estado !== 'respondida' && (
            <button
              type="button"
              onClick={() => void enviar('descartada')}
              disabled={enviando}
              className={BOTON_SECUNDARIO}
            >
              No responder
            </button>
          )}
        </div>
      )}
      {error && (
        <p role="alert" className="mt-2 text-nota text-peligro">
          {error}
        </p>
      )}
    </article>
  );
}
