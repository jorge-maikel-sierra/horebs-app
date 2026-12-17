'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Bandeja from '@/components/comunidad/Bandeja';
import Segmentado from '@/components/formulario/Segmentado';
import CargandoSkeleton from '@/components/CargandoSkeleton';
import { adminFetch } from '@/lib/admin-fetch';
import { avisarCambioComunidad } from '@/lib/comunidad';
import { leerErrorApi } from '@/lib/error-api';
import { formatFecha } from '@/lib/formato';
import DetalleResena from './DetalleResena';
import { ETIQUETA_ESTADO, FILTROS, type Estado, type Resena } from './tipos';

function Estrellas({ n }: { n: number }) {
  return (
    <span aria-label={`${n} de 5 estrellas`} className="shrink-0 text-apoyo text-acento-tinta">
      {'★'.repeat(n)}
      <span className="text-linea-control">{'★'.repeat(5 - n)}</span>
    </span>
  );
}

async function pedir(estado: Estado | 'todas'): Promise<Resena[]> {
  const ruta = estado === 'todas' ? '/admin/resenas' : `/admin/resenas?estado=${estado}`;
  const res = await adminFetch(ruta);
  if (!res.ok) throw new Error(await leerErrorApi(res, 'No se pudieron cargar las reseñas.'));
  return (await res.json()) as Resena[];
}

export default function ResenasPage() {
  const [filtro, setFiltro] = useState<Estado | 'todas'>('para_revisar');
  const [todas, setTodas] = useState<Resena[] | null>(null);
  const [resenas, setResenas] = useState<Resena[] | null>(null);
  const [seleccionId, setSeleccionId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      const [general, lista] = await Promise.all([pedir('todas'), filtro === 'todas' ? null : pedir(filtro)]);
      setTodas(general);
      setResenas(lista ?? general);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar las reseñas.');
    }
  }, [filtro]);

  useEffect(() => {
    const id = setTimeout(() => void cargar(), 0);
    return () => clearTimeout(id);
  }, [cargar]);

  const conteo = useMemo(() => {
    const c: Record<Estado, number> = { para_revisar: 0, pendiente: 0, respondida: 0, descartada: 0, error: 0 };
    for (const r of todas ?? []) c[r.estado] += 1;
    return c;
  }, [todas]);
  const promedio = useMemo(() => {
    const conNota = todas ?? [];
    if (conNota.length === 0) return null;
    return (conNota.reduce((s, r) => s + r.estrellas, 0) / conNota.length).toFixed(1);
  }, [todas]);

  const seleccionada = resenas?.find((r) => r.id === seleccionId) ?? null;

  /** Tras publicar o descartar salta a la siguiente de la lista, sin volver a buscarla. */
  function alResolver(id: string) {
    const lista = resenas ?? [];
    const i = lista.findIndex((r) => r.id === id);
    const siguiente = lista[i + 1] ?? lista[i - 1] ?? null;
    setSeleccionId(siguiente && siguiente.id !== id ? siguiente.id : null);
    void cargar();
    avisarCambioComunidad();
  }

  return (
    <>
      <h1 className="sr-only">Reseñas de Google</h1>
      <div className="pb-3">
        <Segmentado
          etiqueta="Filtrar reseñas"
          unaFilaEnMovil
          valor={filtro}
          onCambiar={(v) => {
            setResenas(null);
            setSeleccionId(null);
            setFiltro(v);
          }}
          opciones={FILTROS.map((f) => ({
            valor: f.valor,
            texto: f.etiqueta,
            conteo: todas ? (f.valor === 'todas' ? todas.length : conteo[f.valor]) : undefined,
          }))}
        />
      </div>

      {error && (
        <p role="alert" className="mb-3 rounded-control bg-peligro-suave p-3 text-apoyo text-peligro">
          {error}
        </p>
      )}

      <Bandeja
        etiqueta="Reseñas"
        hayDetalle={seleccionada !== null}
        lista={
          !resenas ? (
            <div className="p-3">
              <CargandoSkeleton filas={4} />
            </div>
          ) : resenas.length === 0 ? (
            <p className="p-6 text-center text-apoyo text-tinta-2">
              No hay reseñas en esta lista.
            </p>
          ) : (
            <ul className="divide-y divide-linea">
              {resenas.map((r) => (
                <li key={`${r.id}-${r.estado}`}>
                  <button
                    type="button"
                    onClick={() => setSeleccionId(r.id)}
                    aria-current={r.id === seleccionId ? 'true' : undefined}
                    className={`block min-h-14 w-full px-4 py-3 text-left ${
                      r.id === seleccionId ? 'bg-acento-suave' : 'hover:bg-relleno'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Estrellas n={r.estrellas} />
                      <span className="min-w-0 flex-1 truncate text-apoyo font-semibold">{r.autor ?? 'Anónimo'}</span>
                      <span className="shrink-0 text-nota text-tinta-2">
                        {formatFecha(r.creada_en)}
                      </span>
                    </span>
                    <span className="mt-1 line-clamp-2 text-apoyo text-tinta-2">
                      {r.comentario ?? 'Sin comentario'}
                    </span>
                    <span
                      className={`mt-1.5 inline-block rounded-full px-2 py-0.5 text-nota font-medium ${
                        r.estado === 'error'
                          ? 'bg-peligro-suave text-peligro'
                          : r.estado === 'para_revisar'
                            ? 'bg-aviso-suave text-aviso'
                            : 'bg-relleno text-tinta-2'
                      }`}
                    >
                      {ETIQUETA_ESTADO[r.estado]}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )
        }
        detalle={
          seleccionada ? (
            <DetalleResena
              key={`${seleccionada.id}-${seleccionada.estado}`}
              r={seleccionada}
              onVolver={() => setSeleccionId(null)}
              onResuelta={() => alResolver(seleccionada.id)}
              onCambio={() => {
                void cargar();
                avisarCambioComunidad();
              }}
            />
          ) : (
            <div className="hidden flex-1 flex-col items-center justify-center gap-2 p-10 text-center lg:flex">
              <p className="text-titular">
                {conteo.para_revisar > 0
                  ? `${conteo.para_revisar} ${conteo.para_revisar === 1 ? 'reseña espera' : 'reseñas esperan'} tu aprobación`
                  : 'Ninguna reseña espera aprobación'}
              </p>
              <p className="max-w-sm text-apoyo text-tinta-2">
                {promedio && `Promedio en Google: ${promedio} de 5. `}
                Elige una de la lista. Las de 1 a 3 estrellas llegan aquí con un borrador; las de 4 y 5
                se responden solas cuando la publicación automática está activa. La respuesta es pública en Google.
              </p>
            </div>
          )
        }
      />
    </>
  );
}
