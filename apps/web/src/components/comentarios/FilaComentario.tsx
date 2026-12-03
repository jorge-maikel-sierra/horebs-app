'use client';

import { useState } from 'react';
import { accionComentarios, type RespuestaComentario } from '@/lib/comentarios';
import { formatFecha } from '@/lib/formato';
import FormularioTexto from './FormularioTexto';
import { BOTON_SECUNDARIO } from './estilos';

type Props = {
  comentario: RespuestaComentario;
  /** Solo los comentarios de primer nivel se pueden responder. */
  puedeResponder: boolean;
  onCambio: () => void;
};

export default function FilaComentario({ comentario, puedeResponder, onCambio }: Props) {
  const [respondiendo, setRespondiendo] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function ejecutar(accion: () => Promise<string | null>) {
    setOcupado(true);
    setError(null);
    const fallo = await accion();
    setOcupado(false);
    if (fallo) setError(fallo);
    else onCambio();
  }

  const ruta = `/admin/comentarios/${comentario.id}`;

  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
          @{comentario.usuario ?? 'desconocido'}
        </p>
        {comentario.fecha && (
          <p className="text-xs text-zinc-600 dark:text-zinc-400">{formatFecha(comentario.fecha)}</p>
        )}
        {comentario.oculto && (
          <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
            Oculto
          </span>
        )}
      </div>
      <p className="mt-1 text-sm leading-relaxed text-zinc-800 dark:text-zinc-200">{comentario.texto}</p>

      <div className="mt-2 flex flex-wrap gap-2">
        {puedeResponder && (
          <button type="button" onClick={() => setRespondiendo(true)} disabled={ocupado} className={BOTON_SECUNDARIO}>
            Responder
          </button>
        )}
        <button
          type="button"
          disabled={ocupado}
          className={BOTON_SECUNDARIO}
          onClick={() =>
            void ejecutar(() =>
              accionComentarios(
                ruta,
                { method: 'PATCH', body: { oculto: !comentario.oculto } },
                'No se pudo cambiar la visibilidad.',
              ),
            )
          }
        >
          {comentario.oculto ? 'Mostrar' : 'Ocultar'}
        </button>
        {confirmando ? (
          <>
            <button
              type="button"
              disabled={ocupado}
              className={`${BOTON_SECUNDARIO} !border-red-600 !text-red-600 dark:!border-red-400 dark:!text-red-400`}
              onClick={() =>
                void ejecutar(() =>
                  accionComentarios(ruta, { method: 'DELETE' }, 'No se pudo eliminar el comentario.'),
                )
              }
            >
              Sí, eliminar
            </button>
            <button type="button" onClick={() => setConfirmando(false)} className={BOTON_SECUNDARIO}>
              Cancelar
            </button>
          </>
        ) : (
          <button type="button" onClick={() => setConfirmando(true)} disabled={ocupado} className={BOTON_SECUNDARIO}>
            Eliminar
          </button>
        )}
      </div>

      {respondiendo && (
        <FormularioTexto
          etiqueta={`Respuesta pública a @${comentario.usuario ?? 'desconocido'}`}
          boton="Publicar respuesta"
          onCancelar={() => setRespondiendo(false)}
          onEnviar={async (texto) => {
            const fallo = await accionComentarios(
              `${ruta}/respuestas`,
              { method: 'POST', body: { texto } },
              'No se pudo publicar la respuesta.',
            );
            if (!fallo) {
              setRespondiendo(false);
              onCambio();
            }
            return fallo;
          }}
        />
      )}
      {error && (
        <p role="alert" className="mt-2 text-xs text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}
