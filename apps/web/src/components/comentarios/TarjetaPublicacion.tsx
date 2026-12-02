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
          <img src={publicacion.imagen} alt="" className="size-16 shrink-0 rounded-lg object-cover" />
        )}
        <div className="min-w-0">
          <p className="line-clamp-2 text-sm font-medium text-zinc-900 dark:text-zinc-50">
            {publicacion.descripcion ?? 'Publicación sin texto'}
          </p>
          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
            {publicacion.fecha && `${formatFecha(publicacion.fecha)} · `}
            {publicacion.comentarios.length} comentarios
            {publicacion.enlace && (
              <>
                {' · '}
                <a
                  href={publicacion.enlace}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-brand-orange underline"
                >
                  Ver en Instagram
                </a>
              </>
            )}
          </p>
        </div>
      </div>

      <ul className="mt-3 space-y-4 border-l-2 border-zinc-200 pl-3 dark:border-zinc-800">
        {publicacion.comentarios.map((c) => (
          <li key={c.id}>
            <FilaComentario comentario={c} puedeResponder onCambio={onCambio} />
            {c.respuestas.length > 0 && (
              <ul className="mt-3 space-y-3 border-l-2 border-zinc-200 pl-3 dark:border-zinc-800">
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
