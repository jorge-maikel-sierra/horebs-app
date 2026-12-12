'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { usePantallaFija } from '../seguimiento/use-pantalla-fija';
import Bandeja from '@/components/comunidad/Bandeja';
import EncabezadoBandeja, { Cifra } from '@/components/comunidad/EncabezadoBandeja';
import CargandoSkeleton from '@/components/CargandoSkeleton';
import TarjetaPublicacion from '@/components/comentarios/TarjetaPublicacion';
import { adminFetch } from '@/lib/admin-fetch';
import { avisarCambioComunidad, contarSinRespuesta } from '@/lib/comunidad';
import type { Publicacion } from '@/lib/comentarios';
import { leerErrorApi } from '@/lib/error-api';
import { formatFecha } from '@/lib/formato';

const ANILLO =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ink)]';

const sinRespuesta = (p: Publicacion) => contarSinRespuesta([p]);

export default function ComentariosPage() {
  const { ref: refPantalla, alto: altoPantalla } = usePantallaFija<HTMLDivElement>();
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

  const total = useMemo(() => contarSinRespuesta(publicaciones ?? []), [publicaciones]);
  const comentarios = useMemo(
    () => (publicaciones ?? []).reduce((s, p) => s + p.comentarios.length, 0),
    [publicaciones],
  );
  const visibles = useMemo(
    () => (soloPendientes ? (publicaciones ?? []).filter((p) => sinRespuesta(p) > 0) : (publicaciones ?? [])),
    [publicaciones, soloPendientes],
  );
  const seleccionada = publicaciones?.find((p) => p.id === seleccionId) ?? null;

  return (
    <div
      ref={refPantalla}
      style={altoPantalla ? { height: altoPantalla } : undefined}
      className="flex h-[calc(100dvh-4rem)] flex-col overflow-hidden bg-[color:var(--pos-fondo)] p-3 text-[color:var(--pos-texto)] sm:p-4 lg:h-dvh">
      <EncabezadoBandeja titulo="Comentarios de Instagram">
        <Cifra valor={total} etiqueta="sin respuesta" destacada={total > 0} />
        <Cifra valor={comentarios} etiqueta="comentarios" />
        <Cifra valor={publicaciones?.length ?? 0} etiqueta="publicaciones" />
      </EncabezadoBandeja>

      <div className="flex flex-wrap items-center gap-2 pb-3">
        <button
          type="button"
          aria-pressed={soloPendientes}
          onClick={() => setSoloPendientes((v) => !v)}
          className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium ${ANILLO} ${
            soloPendientes
              ? 'bg-[color:var(--pos-primario)] text-white'
              : 'border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] text-[color:var(--pos-secundario)]'
          }`}
        >
          Solo con comentarios sin respuesta
        </button>
        <p className="text-xs text-[color:var(--pos-secundario)]">
          Puedes comentar, responder en público, ocultar o eliminar. Instagram no permite editar un
          comentario ya publicado.
        </p>
      </div>

      {error && (
        <p role="alert" className="mb-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-400">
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
            <p className="p-6 text-center text-sm text-[color:var(--pos-secundario)]">
              {publicaciones.length === 0 ? 'No hay publicaciones.' : 'Todo está respondido.'}
            </p>
          ) : (
            <ul className="divide-y divide-[color:var(--pos-borde)]">
              {visibles.map((p) => {
                const pendientes = sinRespuesta(p);
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => setSeleccionId(p.id)}
                      aria-current={p.id === seleccionId ? 'true' : undefined}
                      className={`flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left ${ANILLO} ${
                        p.id === seleccionId ? 'bg-[color:var(--pos-suave)]' : 'hover:bg-[color:var(--pos-fondo)]'
                      }`}
                    >
                      {p.imagen ? (
                        // eslint-disable-next-line @next/next/no-img-element -- la URL viene de la CDN de Instagram
                        <img src={p.imagen} alt="" className="size-12 shrink-0 rounded-lg object-cover" />
                      ) : (
                        <span aria-hidden="true" className="size-12 shrink-0 rounded-lg bg-[color:var(--pos-skeleton)]" />
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 text-sm font-medium">
                          {p.descripcion ?? 'Publicación sin texto'}
                        </span>
                        <span className="mt-0.5 block text-xs text-[color:var(--pos-secundario)]">
                          {p.fecha && `${formatFecha(p.fecha)} · `}
                          {p.comentarios.length} {p.comentarios.length === 1 ? 'comentario' : 'comentarios'}
                        </span>
                      </span>
                      {pendientes > 0 && (
                        <span
                          title={`${pendientes} sin respuesta`}
                          className="min-w-6 shrink-0 rounded-full bg-[color:var(--pos-primario)] px-1.5 text-center text-xs leading-6 font-bold text-white tabular-nums"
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
                className={`m-2 ml-3 inline-flex min-h-11 items-center gap-1 rounded-lg text-sm font-semibold text-[color:var(--pos-primario)] lg:hidden ${ANILLO}`}
              >
                <span aria-hidden="true">←</span> Publicaciones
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
              <p className="text-lg font-semibold">Elige una publicación</p>
              <p className="max-w-sm text-sm text-[color:var(--pos-secundario)]">
                Las que tienen comentarios sin respuesta muestran un número naranja.
              </p>
            </div>
          )
        }
      />
    </div>
  );
}
