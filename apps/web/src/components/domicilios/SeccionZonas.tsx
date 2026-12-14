'use client';

import { useId, useState, type FormEvent } from 'react';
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
}: {
  zonas: ZonaDomicilio[];
  onCambio: () => void;
  onAviso: (texto: string) => void;
}) {
  const uid = useId();
  const [editando, setEditando] = useState<string | null>(null);
  const [nombre, setNombre] = useState('');
  const [barrios, setBarrios] = useState('');
  const [guardando, setGuardando] = useState(false);

  function empezar(z: ZonaDomicilio | null) {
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
      onAviso(err instanceof Error ? err.message : 'No se pudo guardar la zona.');
    } finally {
      setGuardando(false);
    }
  }

  async function borrar(z: ZonaDomicilio) {
    if (!window.confirm(`¿Borrar la zona ${z.nombre}? Los pedidos quedan sin zona.`)) return;
    const res = await adminFetch(`${RUTA}/${z.id}`, { method: 'DELETE' }).catch(() => null);
    if (!res?.ok) return onAviso('No se pudo borrar la zona.');
    onCambio();
    onAviso('Zona borrada');
  }

  return (
    <section className={TARJETA} aria-labelledby={`${uid}-t`}>
      <h2 id={`${uid}-t`} className="text-lg font-semibold">Zonas de domicilio</h2>
      <p className="mt-1 text-sm text-[color:var(--pos-secundario)]">
        Agrupa los barrios cercanos. Si la dirección del pedido nombra uno de estos barrios, la zona se pone sola; la
        caja también puede cambiarla en cada pedido.
      </p>
      <ul className="mt-3 divide-y divide-[color:var(--pos-borde)]">
        {zonas.map((z) => (
          <li key={z.id} className="flex items-center gap-3 py-3">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{z.nombre}</p>
              <p className="break-words text-xs text-[color:var(--pos-secundario)]">
                {z.barrios.length ? z.barrios.join(', ') : 'Sin barrios'}
              </p>
            </div>
            <button type="button" onClick={() => empezar(z)} className="h-11 rounded-lg px-3 text-sm font-semibold">
              Editar
            </button>
            <button type="button" onClick={() => borrar(z)} className="h-11 rounded-lg px-3 text-sm font-semibold text-red-600 dark:text-red-400">
              Borrar
            </button>
          </li>
        ))}
      </ul>
      {editando === null ? (
        <button
          type="button"
          onClick={() => empezar(null)}
          className="btn-press mt-3 h-11 rounded-lg border border-[color:var(--pos-borde)] px-4 text-sm font-bold"
        >
          Agregar zona
        </button>
      ) : (
        <form onSubmit={guardar} className="mt-3 space-y-3 border-t border-[color:var(--pos-borde)] pt-3">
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
            rows={3}
            maxLength={2000}
            placeholder="Barrios separados por coma"
            value={barrios}
            onChange={(e) => setBarrios(e.target.value)}
            className={claseCampo(false)}
          />
          <div className="flex gap-2">
            <button type="submit" disabled={guardando} className="btn-press h-11 rounded-lg bg-[color:var(--pos-primario)] px-5 text-sm font-bold text-white disabled:opacity-60">
              {guardando ? 'Guardando…' : 'Guardar'}
            </button>
            <button type="button" onClick={() => setEditando(null)} className="h-11 rounded-lg px-4 text-sm font-semibold">
              Cancelar
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
