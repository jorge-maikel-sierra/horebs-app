'use client';

import { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';
import type { MesaSalon, PedidoSalon } from '@/lib/salon';

const REFRESCO_MS = 15_000;

async function leer<T>(ruta: string): Promise<T> {
  const res = await adminFetch(ruta);
  if (!res.ok) throw new Error(await leerErrorApi(res, 'No se pudieron cargar las mesas.'));
  return res.json() as Promise<T>;
}

/** Mesas y pedidos del salón, al día mientras la pantalla esté abierta. */
export function useSalon() {
  const [mesas, setMesas] = useState<MesaSalon[] | null>(null);
  const [pedidos, setPedidos] = useState<PedidoSalon[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const recargar = useCallback(async () => {
    try {
      const [m, p] = await Promise.all([
        leer<MesaSalon[]>('/admin/mesas'),
        leer<PedidoSalon[]>('/admin/salon/pedidos'),
      ]);
      setMesas(m);
      setPedidos(p);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sin conexión.');
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void recargar();
    const t = setInterval(() => void recargar(), REFRESCO_MS);
    return () => clearInterval(t);
  }, [recargar]);

  return { mesas, pedidos, error, recargar };
}
