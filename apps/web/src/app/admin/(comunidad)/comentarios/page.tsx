'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Bandeja from '@/components/comunidad/Bandeja';
import { BOTON_TEXTO } from '@/components/formulario/estilos';
import Segmentado from '@/components/formulario/Segmentado';
import Icono from '@/components/tienda/Icono';
import CargandoSkeleton from '@/components/CargandoSkeleton';
import TarjetaPublicacion from '@/components/comentarios/TarjetaPublicacion';
import { adminFetch } from '@/lib/admin-fetch';
import { avisarCambioComunidad, contarSinRespuesta } from '@/lib/comunidad';
import type { Publicacion } from '@/lib/comentarios';
import { leerErrorApi } from '@/lib/error-api';
import { formatFecha } from '@/lib/formato';

const sinRespuesta = (p: Publicacion) => contarSinRespuesta([p]);

export default function ComentariosPage() {
  const [publicaciones, setPublicaciones] = useState<Publicacion[] | null>(null);
  const [seleccionId, setSeleccionId] = useState<string | null>(null);
  const [soloPendientes, setSoloPendientes] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      const res = await adminFetch('/admin/comentarios');
      if (!res.ok) throw new Error(await leerErrorApi(res, 'No se pudieron cargar los comentarios.'));
      const lista = (await res.json()) as Publicacion[];
      setPublicaciones(lista);
      // En pantalla ancha el detalle no queda vacío: abre la primera con trabajo.
      if (window.matchMedia('(min-width: 1024px)').matches) {
        const inicial = lista.find((p) => sinRespuesta(p) > 0) ?? lista[0];
        setSeleccionId((actual) => actual ?? inicial?.id ?? null);
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar los comentarios.');
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(() => void cargar(), 0);
    return () => clearTimeout(id);
  }, [cargar]);

  const visibles = useMemo(
    () => (soloPendientes ? (publicaciones ?? []).filter((p) => sinRespuesta(p) > 0) : (publicaciones ?? [])),
    [publicaciones, soloPendientes],
  );
  const seleccionada = publicaciones?.find((p) => p.id === seleccionId) ?? null;

  return (
    <>
      <h1 className="sr-only">Comentarios de Instagram</h1>

      <div className="pb-3">
        <Segmentado
          etiqueta="Filtrar publicaciones"
          unaFilaEnMovil
          valor={soloPendientes ? 'pendientes' : 'todas'}
          onCambiar={(v) => setSoloPendientes(v === 'pendientes')}
          opciones={[
            { valor: 'todas', texto: 'Todas', conteo: publicaciones?.length },
            {
              valor: 'pendientes',
              texto: 'Sin respuesta',
              conteo: publicaciones?.filter((p) => sinRespuesta(p) > 0).length,
            },
          ]}
        />
      </div>

      {error && (
        <p role="alert" className="mb-3 rounded-control bg-peligro-suave p-3 text-apoyo text-peligro">
          {error}
        </p>
      )}

      <Bandeja
        etiqueta="Publicaciones"
        hayDetalle={seleccionada !== null}
        lista={
          !publicaciones ? (
            error ? null : (
              <div className="p-3">
                <CargandoSkeleton filas={4} />
              </div>
            )
          ) : visibles.length === 0 ? (
            <p className="p-6 text-center text-apoyo text-tinta-2">
              {publicaciones.length === 0 ? 'No hay publicaciones.' : 'Todo está respondido.'}
            </p>
          ) : (
            <ul className="divide-y divide-linea">
              {visibles.map((p) => {
                const pendientes = sinRespuesta(p);
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => setSeleccionId(p.id)}
                      aria-current={p.id === seleccionId ? 'true' : undefined}
                      className={`flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left ${
                        p.id === seleccionId ? 'bg-acento-suave' : 'hover:bg-relleno'
                      }`}
                    >
                      {p.imagen ? (
                        // eslint-disable-next-line @next/next/no-img-element -- la URL viene de la CDN de Instagram
                        <img src={p.imagen} alt="" className="size-12 shrink-0 rounded-control object-cover" />
                      ) : (
                        <span aria-hidden="true" className="size-12 shrink-0 rounded-control bg-relleno" />
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 text-apoyo font-medium">
                          {p.descripcion ?? 'Publicación sin texto'}
                        </span>
                        <span className="mt-0.5 block text-nota text-tinta-2">
                          {p.fecha && `${formatFecha(p.fecha)} · `}
                          {p.comentarios.length} {p.comentarios.length === 1 ? 'comentario' : 'comentarios'}
                        </span>
                      </span>
                      {pendientes > 0 && (
                        <span
                          title={`${pendientes} sin respuesta`}
                          className="min-w-6 shrink-0 rounded-full bg-accion px-1.5 text-center text-nota leading-6 font-semibold text-sobre-accion tabular-nums"
                        >
                          {pendientes}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )
        }
        detalle={
          seleccionada ? (
            <div className="flex-1">
              <button
                type="button"
                onClick={() => setSeleccionId(null)}
                className={`${BOTON_TEXTO} m-2 lg:hidden`}
              >
                <Icono nombre="atras" tamano={20} /> Publicaciones
              </button>
              <ul>
                <TarjetaPublicacion
                  key={seleccionada.id}
                  publicacion={seleccionada}
                  onCambio={() => {
                    void cargar();
                    avisarCambioComunidad();
                  }}
                />
              </ul>
            </div>
          ) : (
            <div className="hidden flex-1 flex-col items-center justify-center gap-2 p-10 text-center lg:flex">
              <p className="text-titular">Elige una publicación</p>
              <p className="max-w-sm text-apoyo text-tinta-2">
                Las que tienen comentarios sin respuesta muestran un número rojo.
              </p>
            </div>
          )
        }
      />
    </>
  );
}
