'use client';

import { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';
import type { Reparto } from '@/lib/repartos';

const REFRESCO_MS = 20_000;

/** Las entregas del domiciliario, al día mientras la pantalla esté abierta. */
export function useRepartos() {
  const [repartos, setRepartos] = useState<Reparto[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const recargar = useCallback(async () => {
    try {
      const res = await adminFetch('/admin/repartos');
      if (!res.ok) throw new Error(await leerErrorApi(res, 'No se pudieron cargar tus entregas.'));
      setRepartos((await res.json()) as Reparto[]);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sin conexión.');
    }
  }, []);

  useEffect(() => {
    const alVolver = () => {
      if (document.visibilityState === 'visible') void recargar();
    };
    // El service worker le habla a la página cuando llega un aviso nuevo.
    const alAvisar = () => void recargar();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void recargar();
    const t = setInterval(() => void recargar(), REFRESCO_MS);
    document.addEventListener('visibilitychange', alVolver);
    navigator.serviceWorker?.addEventListener('message', alAvisar);
    navigator.serviceWorker?.startMessages();
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', alVolver);
      navigator.serviceWorker?.removeEventListener('message', alAvisar);
    };
  }, [recargar]);

  return { repartos, error, recargar };
}
