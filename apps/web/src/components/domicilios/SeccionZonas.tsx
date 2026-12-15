'use client';

import { useId, useState, type FormEvent } from 'react';
import ModalBase from '@/components/ModalBase';
import ModalConfirmar from '@/components/ModalConfirmar';
import { TARJETA, claseCampo } from '@/components/formulario/estilos';
import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';
import type { ZonaDomicilio } from './tipos';

const RUTA = '/admin/zonas-domicilio';

/** Zonas = grupos de barrios cercanos. La caja las usa para juntar domicilios. */
export default function SeccionZonas({
  zonas,
  onCambio,
  onAviso,
  embebida = false,
}: {
  /** true dentro de un plegable: sin tarjeta ni título propios. */
  embebida?: boolean;
  zonas: ZonaDomicilio[];
  onCambio: () => void;
  onAviso: (texto: string) => void;
}) {
  const uid = useId();
  const [editando, setEditando] = useState<string | null>(null);
  const [nombre, setNombre] = useState('');
  const [barrios, setBarrios] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [aBorrar, setABorrar] = useState<ZonaDomicilio | null>(null);
  const [borrando, setBorrando] = useState(false);
  const [errorForm, setErrorForm] = useState<string | null>(null);

  function empezar(z: ZonaDomicilio | null) {
    setErrorForm(null);
    setEditando(z?.id ?? '');
    setNombre(z?.nombre ?? '');
    setBarrios(z?.barrios.join(', ') ?? '');
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setGuardando(true);
    try {
      const res = await adminFetch(editando ? `${RUTA}/${editando}` : RUTA, {
        method: editando ? 'PATCH' : 'POST',
        body: JSON.stringify({ nombre, barrios }),
      });
      if (!res.ok) throw new Error(await leerErrorApi(res, 'No se pudo guardar la zona.'));
      setEditando(null);
      onCambio();
      onAviso('Zona guardada');
    } catch (err) {
      setErrorForm(err instanceof Error ? err.message : 'No se pudo guardar la zona.');
    } finally {
      setGuardando(false);
    }
  }

  async function borrar() {
    if (!aBorrar) return;
    setBorrando(true);
    const res = await adminFetch(`${RUTA}/${aBorrar.id}`, { method: 'DELETE' }).catch(() => null);
    setBorrando(false);
    setABorrar(null);
    if (!res?.ok) return onAviso('No se pudo borrar la zona.');
    onCambio();
    onAviso('Zona borrada');
  }

  return (
    <section
      className={embebida ? '' : TARJETA}
      aria-labelledby={embebida ? undefined : `${uid}-t`}
      aria-label={embebida ? 'Zonas de domicilio' : undefined}
    >
      {!embebida && <h2 id={`${uid}-t`} className="text-lg font-semibold">Zonas de domicilio</h2>}
      <p className={`text-sm text-[color:var(--pos-secundario)] ${embebida ? '' : 'mt-1'}`}>
        Agrupa los barrios cercanos. Si la dirección del pedido nombra uno de estos barrios, la zona se pone sola; la
        caja también puede cambiarla en cada pedido.
      </p>
      <ul className="mt-3 divide-y divide-[color:var(--pos-borde)]">
        {zonas.map((z) => (
          <li key={z.id} className="flex items-center gap-1 py-2">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{z.nombre}</p>
              <p className="line-clamp-2 break-words text-xs text-[color:var(--pos-secundario)]">
                {z.barrios.length ? z.barrios.join(', ') : 'Sin barrios'}
              </p>
            </div>
            <button type="button" onClick={() => empezar(z)} className="h-10 rounded-lg px-2 text-sm font-semibold">
              Editar
            </button>
            <button type="button" onClick={() => setABorrar(z)} className="h-10 rounded-lg px-2 text-sm font-semibold text-red-600 dark:text-red-400">
              Borrar
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => empezar(null)}
        className="btn-press mt-3 h-11 rounded-lg border border-[color:var(--pos-borde)] px-4 text-sm font-bold"
      >
        Agregar zona
      </button>
      {editando !== null && (
        <ModalBase
          titulo={editando ? 'Editar zona' : 'Agregar zona'}
          ancho="sm"
          cerrarConFondo={false}
          bloqueado={guardando}
          onCerrar={() => setEditando(null)}
          pie={
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setEditando(null)}
                disabled={guardando}
                className="h-11 flex-1 rounded-lg border border-[color:var(--pos-borde)] text-sm font-semibold disabled:opacity-60"
              >
                Cancelar
              </button>
              <button
                type="submit"
                form={`${uid}-form`}
                disabled={guardando}
                className="btn-press h-11 flex-1 rounded-lg bg-[color:var(--pos-primario)] text-sm font-bold text-white disabled:opacity-60"
              >
                {guardando ? 'Guardando…' : 'Guardar'}
              </button>
            </div>
          }
        >
          <form id={`${uid}-form`} onSubmit={guardar} className="space-y-3">
            <input
              aria-label="Nombre de la zona"
              required
              maxLength={60}
              placeholder="Nombre de la zona"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              className={claseCampo(false)}
            />
            <textarea
              aria-label="Barrios de la zona"
              rows={5}
              maxLength={2000}
              placeholder="Barrios separados por coma"
              value={barrios}
              onChange={(e) => setBarrios(e.target.value)}
              className={claseCampo(false)}
            />
            {errorForm && (
              <p role="alert" className="text-sm text-red-600 dark:text-red-400">
                {errorForm}
              </p>
            )}
          </form>
        </ModalBase>
      )}
      {aBorrar && (
        <ModalConfirmar
          titulo={`¿Borrar la zona ${aBorrar.nombre}?`}
          descripcion="Sus barrios dejan de agruparse y los pedidos que la tenían quedan sin zona. No se puede deshacer."
          textoConfirmar="Borrar zona"
          peligro
          cargando={borrando}
          onConfirmar={borrar}
          onCancelar={() => setABorrar(null)}
        />
      )}
    </section>
  );
}
