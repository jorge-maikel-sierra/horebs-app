'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { usePantallaFija } from '../seguimiento/use-pantalla-fija';
import Bandeja from '@/components/comunidad/Bandeja';
import EncabezadoBandeja, { Cifra } from '@/components/comunidad/EncabezadoBandeja';
import CargandoSkeleton from '@/components/CargandoSkeleton';
import { adminFetch } from '@/lib/admin-fetch';
import { avisarCambioComunidad } from '@/lib/comunidad';
import { leerErrorApi } from '@/lib/error-api';
import { formatFecha } from '@/lib/formato';
import DetalleResena from './DetalleResena';
import { ETIQUETA_ESTADO, FILTROS, type Estado, type Resena } from './tipos';

const ANILLO =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ink)]';

function Estrellas({ n }: { n: number }) {
  return (
    <span aria-label={`${n} de 5 estrellas`} className="shrink-0 text-sm text-brand-orange">
      {'★'.repeat(n)}
      <span className="text-zinc-300 dark:text-zinc-700">{'★'.repeat(5 - n)}</span>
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
  const { ref: refPantalla, alto: altoPantalla } = usePantallaFija<HTMLDivElement>();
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
    <div
      ref={refPantalla}
      style={altoPantalla ? { height: altoPantalla } : undefined}
      className="flex h-[calc(100dvh-4rem)] flex-col overflow-hidden bg-[color:var(--pos-fondo)] p-3 text-[color:var(--pos-texto)] sm:p-4 lg:h-dvh">
      <EncabezadoBandeja titulo="Reseñas de Google">
        <Cifra valor={conteo.para_revisar} etiqueta="por aprobar" destacada={conteo.para_revisar > 0} />
        <Cifra valor={conteo.respondida} etiqueta="respondidas" />
        <Cifra valor={promedio ? `${promedio} ★` : '—'} etiqueta="promedio" />
      </EncabezadoBandeja>

      <div role="tablist" aria-label="Filtrar reseñas" className="flex flex-wrap gap-1.5 pb-3">
        {FILTROS.map((f) => {
          const n = f.valor === 'todas' ? (todas?.length ?? 0) : conteo[f.valor];
          return (
            <button
              key={f.valor}
              type="button"
              role="tab"
              aria-selected={filtro === f.valor}
              onClick={() => {
                setResenas(null);
                setSeleccionId(null);
                setFiltro(f.valor);
              }}
              className={`inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-medium ${ANILLO} ${
                filtro === f.valor
                  ? 'bg-[color:var(--pos-primario)] text-white'
                  : 'border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] text-[color:var(--pos-secundario)]'
              }`}
            >
              {f.etiqueta}
              {todas && <span className="text-xs tabular-nums opacity-80">{n}</span>}
            </button>
          );
        })}
      </div>

      {error && (
        <p role="alert" className="mb-3 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-400">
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
            <p className="p-6 text-center text-sm text-[color:var(--pos-secundario)]">
              No hay reseñas en esta lista.
            </p>
          ) : (
            <ul className="divide-y divide-[color:var(--pos-borde)]">
              {resenas.map((r) => (
                <li key={`${r.id}-${r.estado}`}>
                  <button
                    type="button"
                    onClick={() => setSeleccionId(r.id)}
                    aria-current={r.id === seleccionId ? 'true' : undefined}
                    className={`block min-h-14 w-full px-4 py-3 text-left ${ANILLO} ${
                      r.id === seleccionId ? 'bg-[color:var(--pos-suave)]' : 'hover:bg-[color:var(--pos-fondo)]'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <Estrellas n={r.estrellas} />
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold">{r.autor ?? 'Anónimo'}</span>
                      <span className="shrink-0 text-xs text-[color:var(--pos-secundario)]">
                        {formatFecha(r.creada_en)}
                      </span>
                    </span>
                    <span className="mt-1 line-clamp-2 text-sm text-[color:var(--pos-secundario)]">
                      {r.comentario ?? 'Sin comentario'}
                    </span>
                    <span
                      className={`mt-1.5 inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
                        r.estado === 'error'
                          ? 'bg-[color:var(--pos-error-suave)] text-[color:var(--pos-error)]'
                          : r.estado === 'para_revisar'
                            ? 'bg-[color:var(--pos-aviso-suave)] text-[color:var(--pos-aviso)]'
                            : 'bg-[color:var(--pos-skeleton)] text-[color:var(--pos-secundario)]'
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
              <p className="text-lg font-semibold">
                {conteo.para_revisar > 0
                  ? `${conteo.para_revisar} ${conteo.para_revisar === 1 ? 'reseña espera' : 'reseñas esperan'} tu aprobación`
                  : 'Ninguna reseña espera aprobación'}
              </p>
              <p className="max-w-sm text-sm text-[color:var(--pos-secundario)]">
                Elige una de la lista. Las de 1 a 3 estrellas llegan aquí con un borrador; las de 4 y 5
                se responden solas cuando la publicación automática está activa. La respuesta es pública en Google.
              </p>
            </div>
          )
        }
      />
    </div>
  );
}
