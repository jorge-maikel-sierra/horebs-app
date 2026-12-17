'use client';

import { useEffect, useState } from 'react';
import { BOTON_SECUNDARIO } from '@/components/formulario/estilos';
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
    <div className="flex flex-wrap items-center gap-x-3">
      <button
        type="button"
        onClick={cambiar}
        disabled={guardando}
        className={BOTON_SECUNDARIO}
      >
        {combo.activo ? `Pausar ${combo.nombre}` : `Reanudar ${combo.nombre}`}
      </button>
      {!combo.activo && <span className="text-apoyo text-aviso">Pausado: nadie lo puede pedir</span>}
      {error && (
        <span role="alert" className="text-apoyo text-peligro">
          {error}
        </span>
      )}
    </div>
  );
}
