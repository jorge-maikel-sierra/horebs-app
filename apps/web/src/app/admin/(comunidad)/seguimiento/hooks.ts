'use client';

import { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';
import { leerBase64 } from './adjuntos';
import {
  INTERVALO_HILO_MS,
  INTERVALO_LISTA_MS,
  type Conversacion,
  type EstadoConversacion,
  type Mensaje,
  type EntregaMensaje,
} from './tipos';

const MS_RELOJ = 30_000;

/** Hora actual que se refresca sola: los "hace 5 min" no se quedan viejos. */
export function useAhora(): number {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now()), MS_RELOJ);
    return () => clearInterval(id);
  }, []);
  return ahora;
}

function mensajeDeError(err: unknown, porDefecto: string): string {
  return err instanceof Error ? err.message : porDefecto;
}

/**
 * Lista de conversaciones con refresco periódico. Se pausa con la pestaña en
 * segundo plano para no gastar cupo del rate limit.
 */
export function useConversaciones() {
  const [conversaciones, setConversaciones] = useState<Conversacion[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actualizadoEn, setActualizadoEn] = useState<number | null>(null);

  const refrescar = useCallback(async () => {
    try {
      const res = await adminFetch('/admin/seguimiento/conversaciones');
      if (!res.ok) throw new Error('No se pudo cargar la lista.');
      setConversaciones(await res.json());
      setActualizadoEn(Date.now());
      setError(null);
    } catch (err) {
      setError(mensajeDeError(err, 'Error desconocido.'));
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    // setTimeout 0: la primera carga ocurre después del render, no dentro de él.
    const inicial = setTimeout(refrescar, 0);
    const id = setInterval(() => {
      if (!document.hidden) refrescar();
    }, INTERVALO_LISTA_MS);
    return () => {
      clearTimeout(inicial);
      clearInterval(id);
    };
  }, [refrescar]);

  const cambiarEstado = useCallback(
    async (id: string, estado: EstadoConversacion): Promise<string | null> => {
      try {
        const res = await adminFetch(`/admin/seguimiento/conversaciones/${id}`, {
          method: 'PATCH',
          body: JSON.stringify({ estado }),
        });
        if (!res.ok) {
          throw new Error(
            await leerErrorApi(res, 'No se pudo actualizar el estado.'),
          );
        }
        await refrescar();
        return null;
      } catch (err) {
        return mensajeDeError(err, 'No se pudo actualizar el estado.');
      }
    },
    [refrescar],
  );

  return {
    conversaciones,
    cargando,
    error,
    actualizadoEn,
    refrescar,
    cambiarEstado,
  };
}

async function leerEntregas(ruta: string): Promise<Map<string, EntregaMensaje>> {
  try {
    const res = await adminFetch(ruta);
    if (!res.ok) return new Map();
    const filas: (EntregaMensaje & { mensaje_id: string })[] = await res.json();
    return new Map(filas.map((f) => [f.mensaje_id, f]));
  } catch {
    return new Map();
  }
}

/**
 * Hilo de una conversación: carga inicial, refresco cada 5 s y envío. Se usa
 * con `key={conversacionId}`, así que cada conversación tiene su propia
 * instancia y no hay que limpiar el estado al cambiar de una a otra.
 */
export function useHilo(conversacionId: string) {
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    try {
      const base = `/admin/seguimiento/conversaciones/${conversacionId}`;
      const [res, entregas] = await Promise.all([
        adminFetch(`${base}/mensajes`),
        // Las palomitas son un extra: si fallan, el chat se ve igual.
        leerEntregas(`${base}/entregas`),
      ]);
      if (!res.ok) throw new Error('No se pudo cargar la conversación.');
      const lista: Mensaje[] = await res.json();
      setMensajes(
        lista.map((m) => ({ ...m, entrega: entregas.get(m.id) ?? null })),
      );
      setError(null);
    } catch (err) {
      setError(mensajeDeError(err, 'Error desconocido.'));
    } finally {
      setCargando(false);
    }
  }, [conversacionId]);

  useEffect(() => {
    const inicial = setTimeout(cargar, 0);
    const id = setInterval(() => {
      if (!document.hidden) cargar();
    }, INTERVALO_HILO_MS);
    return () => {
      clearTimeout(inicial);
      clearInterval(id);
    };
  }, [cargar]);

  const enviar = useCallback(
    async (texto: string): Promise<string | null> => {
      try {
        const res = await adminFetch(
          `/admin/seguimiento/conversaciones/${conversacionId}/mensajes`,
          { method: 'POST', body: JSON.stringify({ texto }) },
        );
        if (!res.ok) {
          throw new Error(
            await leerErrorApi(res, 'No se pudo enviar el mensaje.'),
          );
        }
        await cargar();
        return null;
      } catch (err) {
        return mensajeDeError(err, 'No se pudo enviar el mensaje.');
      }
    },
    [conversacionId, cargar],
  );

  const enviarArchivo = useCallback(
    async (archivo: File, leyenda: string): Promise<string | null> => {
      try {
        const res = await adminFetch(
          `/admin/seguimiento/conversaciones/${conversacionId}/archivos`,
          {
            method: 'POST',
            body: JSON.stringify({
              nombre: archivo.name,
              mime: archivo.type,
              datos_base64: await leerBase64(archivo),
              ...(leyenda ? { leyenda } : {}),
            }),
          },
        );
        if (!res.ok) {
          throw new Error(
            await leerErrorApi(res, 'No se pudo enviar el archivo.'),
          );
        }
        await cargar();
        return null;
      } catch (err) {
        return mensajeDeError(err, 'No se pudo enviar el archivo.');
      }
    },
    [conversacionId, cargar],
  );

  const enviarCatalogo = useCallback(async (): Promise<string | null> => {
    try {
      const res = await adminFetch(
        `/admin/seguimiento/conversaciones/${conversacionId}/catalogo`,
        { method: 'POST', body: '{}' },
      );
      if (!res.ok) {
        return await leerErrorApi(res, 'No se pudo enviar el catálogo.');
      }
      await cargar();
      return null;
    } catch {
      return 'No se pudo enviar el catálogo.';
    }
  }, [conversacionId, cargar]);

  return { mensajes, cargando, error, enviar, enviarArchivo, enviarCatalogo };
}
