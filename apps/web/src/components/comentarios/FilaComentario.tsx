'use client';

import { useState } from 'react';
import { accionComentarios, type RespuestaComentario } from '@/lib/comentarios';
import { formatFecha } from '@/lib/formato';
import FormularioTexto from './FormularioTexto';
import { BOTON_PELIGRO, BOTON_SECUNDARIO, BOTON_TEXTO } from '@/components/formulario/estilos';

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
        <p className="text-apoyo font-semibold text-tinta">
          @{comentario.usuario ?? 'desconocido'}
        </p>
        {comentario.fecha && (
          <p className="text-nota text-tinta-2">{formatFecha(comentario.fecha)}</p>
        )}
        {comentario.oculto && (
          <span className="rounded-full bg-relleno px-2 py-0.5 text-nota font-medium text-tinta">
            Oculto
          </span>
        )}
      </div>
      <p className="mt-1 text-apoyo leading-relaxed text-tinta">{comentario.texto}</p>

      <div className="-ml-3 flex flex-wrap items-center">
        {puedeResponder && (
          <button type="button" onClick={() => setRespondiendo(true)} disabled={ocupado} className={BOTON_TEXTO}>
            Responder
          </button>
        )}
        <button
          type="button"
          disabled={ocupado}
          className={`${BOTON_TEXTO} !text-tinta-2`}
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
              className={BOTON_PELIGRO}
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
          <button type="button" onClick={() => setConfirmando(true)} disabled={ocupado} className={`${BOTON_TEXTO} !text-tinta-2`}>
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
        <p role="alert" className="mt-2 text-nota text-peligro">
          {error}
        </p>
      )}
    </div>
  );
}
