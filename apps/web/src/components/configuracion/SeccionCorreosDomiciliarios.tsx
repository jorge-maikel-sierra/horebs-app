'use client';

import { useEffect, useId, useState, type FormEvent } from 'react';
import CargandoSkeleton from '@/components/CargandoSkeleton';
import Campo from '@/components/formulario/Campo';
import Interruptor from '@/components/formulario/Interruptor';
import { FOCO, TARJETA, claseCampo } from '@/components/formulario/estilos';
import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';

export interface CorreoDomiciliario {
  id: string;
  correo: string;
  nombre: string | null;
  activo: boolean;
}

const RUTA = '/admin/correos-domiciliarios';

/**
 * Correos que reciben los avisos de domicilio. Cada uno tiene su interruptor:
 * apagarlo pausa los correos sin borrar la dirección.
 */
export default function SeccionCorreosDomiciliarios({
  onAviso,
  onCambio,
  embebida = false,
}: {
  /** true dentro de un plegable: sin tarjeta ni título propios. */
  embebida?: boolean;
  onAviso: (texto: string, error?: boolean) => void;
  /** Se llama con la lista cada vez que cambia (la pantalla la usa para asignar). */
  onCambio?: (lista: CorreoDomiciliario[]) => void;
}) {
  const uid = useId();
  const [correos, setCorreos] = useState<CorreoDomiciliario[] | null>(null);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [pendiente, setPendiente] = useState<string | null>(null);

  useEffect(() => {
    adminFetch(RUTA)
      .then(async (res) => {
        if (!res.ok) {
          throw new Error(
            await leerErrorApi(res, 'No se pudieron cargar los correos.'),
          );
        }
        setCorreos(await res.json());
      })
      .catch((err) =>
        setErrorCarga(
          err instanceof Error
            ? err.message
            : 'No se pudieron cargar los correos.',
        ),
      );
  }, []);

  useEffect(() => {
    if (correos) onCambio?.(correos);
  }, [correos, onCambio]);

  async function alternar(c: CorreoDomiciliario) {
    if (pendiente) return;
    setPendiente(c.id);
    const res = await adminFetch(`${RUTA}/${c.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ activo: !c.activo }),
    }).catch(() => null);
    setPendiente(null);
    if (!res?.ok) {
      onAviso(`No se pudo cambiar ${c.correo}. Inténtalo de nuevo.`, true);
      return;
    }
    const actualizado: CorreoDomiciliario = await res.json();
    setCorreos((lista) =>
      (lista ?? []).map((x) => (x.id === actualizado.id ? actualizado : x)),
    );
    onAviso(
      actualizado.activo
        ? `${etiquetaDe(actualizado)} vuelve a recibir los correos`
        : `${etiquetaDe(actualizado)} queda en pausa`,
    );
  }

  async function eliminar(c: CorreoDomiciliario) {
    if (pendiente) return;
    const pregunta = `¿Borrar ${c.correo}? Si solo es por hoy, mejor apágalo.`;
    if (!window.confirm(pregunta)) return;
    setPendiente(c.id);
    const res = await adminFetch(`${RUTA}/${c.id}`, { method: 'DELETE' }).catch(
      () => null,
    );
    setPendiente(null);
    if (!res?.ok) {
      onAviso(`No se pudo borrar ${c.correo}.`, true);
      return;
    }
    setCorreos((lista) => (lista ?? []).filter((x) => x.id !== c.id));
    onAviso('Correo borrado');
  }

  const activos = correos?.filter((c) => c.activo).length ?? 0;

  return (
    <section
      className={embebida ? '' : TARJETA}
      aria-labelledby={embebida ? undefined : `${uid}-titulo`}
      aria-label={embebida ? 'Domiciliarios' : undefined}
    >
      {!embebida && (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h2
            id={`${uid}-titulo`}
            className="text-lg font-semibold text-[color:var(--pos-texto)]"
          >
            Domiciliarios
          </h2>
          {correos && (
            <span className="rounded-full bg-[color:var(--pos-fondo)] px-3 py-1 text-xs font-bold text-[color:var(--pos-secundario)] tabular-nums">
              {activos} de {correos.length} activos
            </span>
          )}
        </div>
      )}
      <p className={`text-sm text-[color:var(--pos-secundario)] ${embebida ? '' : 'mt-1'}`}>
        El correo con el pedido le llega solo al domiciliario que asignas a cada
        domicilio. Apaga a quien no trabaja hoy: no se borra, no aparece para
        asignar y lo vuelves a encender cuando quieras.
      </p>

      {errorCarga && (
        <p role="alert" className="mt-3 text-sm text-red-600 dark:text-red-400">
          {errorCarga}
        </p>
      )}

      {correos === null && !errorCarga ? (
        <CargandoSkeleton filas={2} />
      ) : (
        <>
          {correos && correos.length > 0 && activos === 0 && (
            <p className="mt-3 rounded-lg bg-[color:var(--pos-suave)] px-3 py-2 text-xs text-[color:var(--pos-texto)]">
              Todos están apagados: no hay a quién asignarle domicilios.
            </p>
          )}
          <ul className="mt-3 divide-y divide-[color:var(--pos-borde)]">
            {(correos ?? []).map((c) => (
              <FilaCorreo
                key={c.id}
                correo={c}
                idBase={`${uid}-${c.id}`}
                ocupado={pendiente !== null}
                onAlternar={() => alternar(c)}
                onEliminar={() => eliminar(c)}
              />
            ))}
          </ul>
          <FormularioNuevoCorreo
            onCreado={(nuevo) => {
              setCorreos((lista) => [...(lista ?? []), nuevo]);
              onAviso('Correo agregado');
            }}
          />
        </>
      )}
    </section>
  );
}

function etiquetaDe(c: CorreoDomiciliario): string {
  return c.nombre || c.correo;
}

function FilaCorreo({
  correo: c,
  idBase,
  ocupado,
  onAlternar,
  onEliminar,
}: {
  correo: CorreoDomiciliario;
  idBase: string;
  ocupado: boolean;
  onAlternar: () => void;
  onEliminar: () => void;
}) {
  return (
    <li className="flex items-center gap-2 py-2">
      <div className="min-w-0 flex-1">
        <p
          id={`${idBase}-nombre`}
          className={`truncate font-semibold ${
            c.activo
              ? 'text-[color:var(--pos-texto)]'
              : 'text-[color:var(--pos-secundario)]'
          }`}
        >
          {etiquetaDe(c)}
        </p>
        <p
          id={`${idBase}-desc`}
          className="truncate text-xs text-[color:var(--pos-secundario)]"
        >
          {c.nombre ? `${c.correo} · ` : ''}
          {c.activo ? 'Recibe los correos' : 'En pausa'}
        </p>
      </div>
      <Interruptor
        encendido={c.activo}
        etiquetadoPor={`${idBase}-nombre`}
        descritoPor={`${idBase}-desc`}
        deshabilitado={ocupado}
        onCambiar={onAlternar}
      />
      <button
        type="button"
        onClick={onEliminar}
        disabled={ocupado}
        aria-label={`Borrar ${c.correo}`}
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-zinc-400 hover:bg-zinc-100 hover:text-red-600 disabled:opacity-60 dark:hover:bg-zinc-800 dark:hover:text-red-400 ${FOCO}`}
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" />
        </svg>
      </button>
    </li>
  );
}

function FormularioNuevoCorreo({
  onCreado,
}: {
  onCreado: (nuevo: CorreoDomiciliario) => void;
}) {
  const idCorreo = useId();
  const idNombre = useId();
  const [correo, setCorreo] = useState('');
  const [nombre, setNombre] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function agregar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setGuardando(true);
    try {
      const res = await adminFetch(RUTA, {
        method: 'POST',
        body: JSON.stringify(nombre.trim() ? { correo, nombre } : { correo }),
      });
      if (!res.ok) {
        throw new Error(await leerErrorApi(res, 'No se pudo agregar.'));
      }
      onCreado(await res.json());
      setCorreo('');
      setNombre('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo agregar.');
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form
      onSubmit={agregar}
      className="mt-4 space-y-3 border-t border-[color:var(--pos-borde)] pt-4"
    >
      <Campo id={idCorreo} etiqueta="Agregar correo" error={error ?? undefined}>
        <input
          id={idCorreo}
          required
          type="email"
          inputMode="email"
          autoComplete="off"
          value={correo}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${idCorreo}-error` : undefined}
          onChange={(e) => setCorreo(e.target.value)}
          className={claseCampo(Boolean(error))}
        />
      </Campo>
      <Campo id={idNombre} etiqueta="Nombre (opcional)">
        <input
          id={idNombre}
          type="text"
          maxLength={80}
          autoComplete="off"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          className={claseCampo(false)}
        />
      </Campo>
      <button
        type="submit"
        disabled={guardando}
        className="btn-press h-11 rounded-lg bg-[color:var(--pos-primario)] px-5 text-sm font-bold text-white hover:bg-[color:var(--pos-primario-hover)] outline-none focus-visible:ring-2 focus-visible:ring-brand-orange/60 disabled:opacity-60"
      >
        {guardando ? 'Agregando…' : 'Agregar'}
      </button>
    </form>
  );
}
