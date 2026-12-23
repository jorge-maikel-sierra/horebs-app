'use client';

import { useCallback, useEffect, useState } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import {
  EVENTO_REFRESCAR_COMUNIDAD,
  SIN_PENDIENTES,
  contarSinRespuesta,
  type IdCanal,
  type Pendientes,
} from '@/lib/comunidad';
import { useModulos } from '@/lib/use-modulos';
import { useRol } from '@/lib/use-rol';

const POLL_MS = 60_000;

async function leer<T>(ruta: string): Promise<T[] | null> {
  try {
    const res = await adminFetch(ruta);
    return res.ok ? ((await res.json()) as T[]) : null;
  } catch {
    return null;
  }
}

/**
 * Cuánto espera en cada bandeja. Un canal que falla conserva su último
 * número (no se pinta un 0 falso) y uno apagado no se consulta.
 */
export function usePendientesComunidad(): {
  pendientes: Pendientes;
  disponibles: IdCanal[];
  cargado: boolean;
} {
  const { session } = useRol();
  const { cargando, activo } = useModulos();
  const conChats = activo('seguimiento');
  const [pendientes, setPendientes] = useState<Pendientes>(SIN_PENDIENTES);
  const [cargado, setCargado] = useState(false);

  const cargar = useCallback(async () => {
    const [chats, resenas, publicaciones] = await Promise.all([
      conChats ? leer<{ estado: string }>('/admin/seguimiento/conversaciones') : [],
      leer<unknown>('/admin/resenas?estado=para_revisar'),
      leer<Parameters<typeof contarSinRespuesta>[0][number]>('/admin/comentarios'),
    ]);
    setPendientes((previo) => ({
      chats: chats ? chats.filter((c) => c.estado === 'derivado').length : previo.chats,
      resenas: resenas ? resenas.length : previo.resenas,
      instagram: publicaciones ? contarSinRespuesta(publicaciones) : previo.instagram,
    }));
    setCargado(true);
  }, [conChats]);

  useEffect(() => {
    if (!session || cargando) return;
    const primero = setTimeout(() => void cargar(), 0);
    const id = setInterval(() => void cargar(), POLL_MS);
    const alCambiar = () => void cargar();
    window.addEventListener(EVENTO_REFRESCAR_COMUNIDAD, alCambiar);
    return () => {
      clearTimeout(primero);
      clearInterval(id);
      window.removeEventListener(EVENTO_REFRESCAR_COMUNIDAD, alCambiar);
    };
  }, [session, cargando, cargar]);

  const disponibles: IdCanal[] = conChats
    ? ['chats', 'resenas', 'instagram']
    : ['resenas', 'instagram'];
  return { pendientes, disponibles, cargado };
}
