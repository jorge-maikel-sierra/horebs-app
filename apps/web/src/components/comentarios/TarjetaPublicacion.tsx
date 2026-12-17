'use client';

import { accionComentarios, type Publicacion } from '@/lib/comentarios';
import { formatFecha } from '@/lib/formato';
import FilaComentario from './FilaComentario';
import FormularioTexto from './FormularioTexto';

export default function TarjetaPublicacion({
  publicacion,
  onCambio,
}: {
  publicacion: Publicacion;
  onCambio: () => void;
}) {
  return (
    <li className="p-4">
      <div className="flex gap-3">
        {publicacion.imagen && (
          // eslint-disable-next-line @next/next/no-img-element -- la URL viene de la CDN de Instagram
          <img src={publicacion.imagen} alt="" className="size-16 shrink-0 rounded-control object-cover" />
        )}
        <div className="min-w-0">
          <p className="line-clamp-2 text-apoyo font-medium text-tinta">
            {publicacion.descripcion ?? 'Publicación sin texto'}
          </p>
          <p className="mt-1 text-nota text-tinta-2">
            {publicacion.fecha && `${formatFecha(publicacion.fecha)} · `}
            {publicacion.comentarios.length} comentarios
            {publicacion.enlace && (
              <>
                {' · '}
                <a
                  href={publicacion.enlace}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-acento-tinta underline"
                >
                  Ver en Instagram
                </a>
              </>
            )}
          </p>
        </div>
      </div>

      <ul className="mt-4 mb-4 space-y-3">
        {publicacion.comentarios.map((c) => (
          <li key={c.id}>
            <FilaComentario comentario={c} puedeResponder onCambio={onCambio} />
            {c.respuestas.length > 0 && (
              <ul className="mt-2 space-y-3 border-l-2 border-linea pl-4">
                {c.respuestas.map((r) => (
                  <li key={r.id}>
                    <FilaComentario comentario={r} puedeResponder={false} onCambio={onCambio} />
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>

      <FormularioTexto
        etiqueta="Nuevo comentario en esta publicación"
        boton="Comentar"
        onEnviar={async (texto) => {
          const fallo = await accionComentarios(
            `/admin/comentarios/publicaciones/${publicacion.id}/comentarios`,
            { method: 'POST', body: { texto } },
            'No se pudo publicar el comentario.',
          );
          if (!fallo) onCambio();
          return fallo;
        }}
      />
    </li>
  );
}
