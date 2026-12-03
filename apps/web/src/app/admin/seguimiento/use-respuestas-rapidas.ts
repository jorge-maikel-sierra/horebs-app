'use client';

import { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';
import type { RespuestaRapida } from './tipos';

const RUTA = '/admin/respuestas-rapidas';

/** "/cat" → "cat". null si lo escrito no es un atajo. */
export function consultaDeAtajo(texto: string): string | null {
  return /^\/\S*$/.test(texto) ? texto.slice(1).toLowerCase() : null;
}

export function filtrarRespuestas(
  lista: RespuestaRapida[],
  consulta: string,
): RespuestaRapida[] {
  return lista.filter((r) => r.atajo.includes(consulta));
}

export function useRespuestasRapidas() {
  const [respuestas, setRespuestas] = useState<RespuestaRapida[]>([]);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      const res = await adminFetch(RUTA);
      if (!res.ok) {
        setError(await leerErrorApi(res, 'No se pudieron cargar las respuestas.'));
        return;
      }
      setRespuestas(await res.json());
      setError(null);
    } catch {
      setError('No se pudieron cargar las respuestas.');
    }
  }, []);

  useEffect(() => {
    const id = setTimeout(cargar, 0);
    return () => clearTimeout(id);
  }, [cargar]);

  /** Devuelve el motivo del fallo, o null si salió bien. */
  const cambiar = useCallback(
    async (
      method: 'POST' | 'PATCH' | 'DELETE',
      id: string | null,
      datos?: { atajo: string; texto: string },
    ): Promise<string | null> => {
      try {
        const res = await adminFetch(id ? `${RUTA}/${id}` : RUTA, {
          method,
          body: datos ? JSON.stringify(datos) : undefined,
        });
        if (!res.ok) return await leerErrorApi(res, 'No se pudo guardar.');
        await cargar();
        return null;
      } catch {
        return 'No se pudo guardar.';
      }
    },
    [cargar],
  );

  return { respuestas, error, cambiar };
}

export type Rapidas = ReturnType<typeof useRespuestasRapidas>;
