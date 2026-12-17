'use client';

import { useMemo, useState } from 'react';
import CargandoSkeleton from '@/components/CargandoSkeleton';
import EstadoVacio from '@/components/EstadoVacio';
import Segmentado from '@/components/formulario/Segmentado';
import { BOTON_PRINCIPAL, BOTON_SECUNDARIO, CAMPO, LISTA } from '@/components/formulario/estilos';
import EncabezadoPagina from '@/components/panel/EncabezadoPagina';
import {
  IconoDocumento,
  IconoEditar,
  IconoExterno,
  IconoPapelera,
} from './iconos';
import {
  formatFecha,
  minutosLectura,
  normalizar,
  type BlogPost,
  type Estado,
} from './tipos';

type Filtro = 'todos' | Estado;

function Miniatura({ url }: { url: string | null }) {
  const [fallida, setFallida] = useState(false);
  if (!url || fallida) {
    return (
      <span className="flex h-14 w-20 shrink-0 items-center justify-center rounded-control bg-acento-suave text-acento-tinta sm:h-16 sm:w-24">
        <IconoDocumento />
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- URL externa arbitraria del admin, no vale la pena optimizarla con next/image.
    <img
      src={url}
      alt=""
      loading="lazy"
      onError={() => setFallida(true)}
      className="h-14 w-20 shrink-0 rounded-control object-cover sm:h-16 sm:w-24"
    />
  );
}

const BOTON_ACCION = `presionable inline-flex h-11 items-center gap-1.5 rounded-control px-3 text-apoyo font-semibold transition-colors sm:w-11 sm:justify-center sm:px-0`;

export default function ListaArticulos({
  posts,
  cargando,
  errorCarga,
  onNuevo,
  onEditar,
  onEliminar,
  onReintentar,
}: {
  posts: BlogPost[];
  cargando: boolean;
  errorCarga: boolean;
  onNuevo: () => void;
  onEditar: (post: BlogPost) => void;
  onEliminar: (post: BlogPost) => void;
  onReintentar: () => void;
}) {
  const [busqueda, setBusqueda] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todos');

  const conteo = useMemo(
    () => ({
      todos: posts.length,
      publicado: posts.filter((p) => p.estado === 'publicado').length,
      borrador: posts.filter((p) => p.estado === 'borrador').length,
    }),
    [posts],
  );

  const visibles = useMemo(() => {
    const q = normalizar(busqueda.trim());
    return posts.filter((p) => {
      if (filtro !== 'todos' && p.estado !== filtro) return false;
      if (!q) return true;
      return (
        normalizar(p.titulo).includes(q) ||
        normalizar(p.slug).includes(q) ||
        normalizar(p.etiqueta ?? '').includes(q)
      );
    });
  }, [posts, busqueda, filtro]);

  const FILTROS: { clave: Filtro; texto: string }[] = [
    { clave: 'todos', texto: 'Todos' },
    { clave: 'publicado', texto: 'Publicados' },
    { clave: 'borrador', texto: 'Borradores' },
  ];

  return (
    <div>
      <EncabezadoPagina
        titulo="Blog"
        detalle="Artículos que salen en la página."
        accion={
          <button type="button" onClick={onNuevo} className={BOTON_PRINCIPAL}>
            Nuevo artículo
          </button>
        }
      />

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Segmentado
          etiqueta="Filtrar por estado"
          valor={filtro}
          onCambiar={setFiltro}
          opciones={FILTROS.map((f) => ({ valor: f.clave, texto: f.texto, conteo: conteo[f.clave] }))}
        />
        <input
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar artículo"
          aria-label="Buscar artículos"
          className={`${CAMPO} flex-1 basis-56 sm:max-w-sm`}
        />
      </div>

      <div className="mt-4" aria-live="polite">
        {cargando ? (
          <CargandoSkeleton filas={5} />
        ) : errorCarga ? (
          <div className="rounded-tarjeta bg-peligro-suave p-5 text-apoyo text-peligro">
            <p className="font-semibold">
              No se pudieron cargar los artículos.
            </p>
            <button
              type="button"
              onClick={onReintentar}
              className={`${BOTON_SECUNDARIO} mt-3`}
            >
              Reintentar
            </button>
          </div>
        ) : posts.length === 0 ? (
          <EstadoVacio
            icon={<IconoDocumento />}
            accion={
              <button type="button" onClick={onNuevo} className={BOTON_SECUNDARIO}>
                Escribir el primero
              </button>
            }
          >
            Todavía no hay artículos. Puedes guardar uno como borrador y publicarlo cuando esté listo.
          </EstadoVacio>
        ) : visibles.length === 0 ? (
          <EstadoVacio>Ningún artículo coincide con la búsqueda.</EstadoVacio>
        ) : (
          <ul className={LISTA}>
            {visibles.map((post) => {
              const minutos = minutosLectura(post.contenido);
              const fecha = post.publicado_en
                ? `Publicado ${formatFecha(post.publicado_en)}`
                : `Creado ${formatFecha(post.created_at)}`;
              return (
                <li
                  key={post.id}
                  className="flex flex-wrap items-center gap-x-4 px-4 py-3 sm:px-5"
                >
                  <div className="flex min-w-0 basis-full gap-3 sm:basis-0 sm:flex-1 sm:gap-4">
                    <Miniatura url={post.imagen_url} />
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onEditar(post)}
                        className="line-clamp-2 rounded text-left text-titular"
                      >
                        {post.titulo}
                      </button>
                      <p className="mt-1 text-nota text-tinta-2">
                        {post.estado === 'borrador' && (
                          <span className="mr-2 rounded-full bg-aviso-suave px-2 py-0.5 text-aviso">Borrador</span>
                        )}
                        {[post.etiqueta, fecha, minutos > 0 && `${minutos} min de lectura`]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                  </div>

                  <div className="-mb-2 flex w-full items-center justify-end gap-1 sm:mb-0 sm:w-auto">
                    {post.estado === 'publicado' && (
                      <a
                        href={`/blog/${post.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        title="Ver en el sitio"
                        className={`${BOTON_ACCION} text-tinta-2 hover:bg-relleno hover:text-tinta`}
                      >
                        <IconoExterno />
                        <span className="sm:sr-only">Ver</span>
                        <span className="sr-only">
                          {' '}
                          (se abre en una pestaña nueva)
                        </span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => onEditar(post)}
                      title="Editar"
                      className={`${BOTON_ACCION} text-tinta-2 hover:bg-relleno hover:text-acento-tinta`}
                    >
                      <IconoEditar />
                      <span className="sm:sr-only">Editar</span>
                      <span className="sr-only"> {post.titulo}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onEliminar(post)}
                      title="Eliminar"
                      className={`${BOTON_ACCION} text-peligro hover:bg-peligro-suave`}
                    >
                      <IconoPapelera />
                      <span className="sm:sr-only">Eliminar</span>
                      <span className="sr-only"> {post.titulo}</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
