'use client';

import { useEffect, useState } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';

type Combo = { id: string; nombre: string; activo: boolean };

/**
 * Pausar el combo cuando la cocina no da abasto: deja de salir en la web y el
 * bot de WhatsApp dice que hoy no está. Sin combo en el catálogo no se muestra.
 */
export default function PausaCombo() {
  const [combo, setCombo] = useState<Combo | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    adminFetch('/admin/combo')
      .then((res) => (res.ok ? (res.json() as Promise<Combo>) : null))
      .then(setCombo)
      .catch(() => setCombo(null));
  }, []);

  if (!combo) return null;

  async function cambiar() {
    if (!combo) return;
    setGuardando(true);
    setError(null);
    const res = await adminFetch('/admin/combo', {
      method: 'PATCH',
      body: JSON.stringify({ activo: !combo.activo }),
    });
    if (res.ok) {
      setCombo((await res.json()) as Combo);
    } else {
      setError(await leerErrorApi(res, 'No se pudo cambiar el combo.'));
    }
    setGuardando(false);
  }

  return (
    <div className="flex items-center gap-1.5 sm:gap-2">
      <span className="text-xs text-zinc-600 sm:text-sm dark:text-zinc-400">
        {combo.nombre}:{' '}
        <strong
          className={
            combo.activo
              ? 'text-green-700 dark:text-green-500'
              : 'text-red-600 dark:text-red-400'
          }
        >
          {combo.activo ? 'a la venta' : 'pausado'}
        </strong>
      </span>
      <button
        type="button"
        onClick={cambiar}
        disabled={guardando}
        className="rounded-lg border border-zinc-300 px-2 py-1 text-xs font-semibold sm:px-3 sm:py-1.5 sm:text-sm text-zinc-700 hover:border-accent-ink disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300"
      >
        {combo.activo ? 'Pausar' : 'Reanudar'}
      </button>
      {error && (
        <span className="text-sm text-red-600 dark:text-red-400">{error}</span>
      )}
    </div>
  );
}
