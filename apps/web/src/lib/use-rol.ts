'use client';

import { useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import type { Permisos } from '@/lib/areas-panel';

export type Rol = 'admin' | 'empleado' | 'mesero' | 'domiciliario' | 'cocina';

export const ETIQUETA_ROL: Record<Rol, string> = {
  admin: 'Administrador',
  empleado: 'Empleado',
  mesero: 'Mesero',
  domiciliario: 'Domiciliario',
  cocina: 'Cocina',
};

type EstadoRol = {
  cargando: boolean;
  session: Session | null;
  rol: Rol | null;
  /** Lo que el admin le dio o le quitó a esta persona, además de su rol. */
  permisos: Permisos;
  /** Tiene rol, pero el admin le suspendió el acceso. */
  suspendido: boolean;
};

/**
 * Chequeo de rol del lado del cliente — sirve para mostrar/ocultar UI y
 * redirigir. La seguridad real vive en el guard del API (RolesGuard),
 * que valida el token contra Supabase en cada request.
 */
export function useRol(): EstadoRol {
  const [estado, setEstado] = useState<EstadoRol>({
    cargando: true,
    session: null,
    rol: null,
    permisos: {},
    suspendido: false,
  });
  const usuarioIdRef = useRef<string | null>(null);

  useEffect(() => {
    let activo = true;

    async function cargar(session: Session | null) {
      usuarioIdRef.current = session?.user.id ?? null;
      if (!session) {
        if (activo) setEstado({
          cargando: false,
          session: null,
          rol: null,
          permisos: {},
          suspendido: false,
        });
        return;
      }
      const [{ data }, { data: ajustes }] = await Promise.all([
        supabase
          .from('perfiles_staff')
          .select('rol, activo')
          .eq('id', session.user.id)
          .maybeSingle(),
        supabase
          .from('permisos_usuario')
          .select('area, acceso')
          .eq('usuario_id', session.user.id),
      ]);
      const suspendido = data?.activo === false;
      if (activo) {
        setEstado({
          cargando: false,
          session,
          // Una cuenta suspendida se ve como una sin rol: no abre nada.
          rol: suspendido ? null : ((data?.rol as Rol | undefined) ?? null),
          permisos: Object.fromEntries(
            (ajustes ?? []).map((a) => [a.area as string, a.acceso as boolean]),
          ) as Permisos,
          suspendido,
        });
      }
    }

    supabase.auth.getSession().then(({ data }) => cargar(data.session));

    const { data: subscripcion } = supabase.auth.onAuthStateChange(
      (event, session) => {
        // TOKEN_REFRESHED se dispara solo, sin cambio real de sesión, cada
        // vez que la pestaña recupera el foco (comportamiento del SDK) — no
        // debe forzar un remount de todo lo que usa RequireRol.
        if (event === 'TOKEN_REFRESHED') {
          setEstado((prev) => ({ ...prev, session }));
          return;
        }
        // Igual con SIGNED_IN: el SDK lo vuelve a emitir al recuperar la
        // sesión cuando la pestaña pasa de oculta a visible. Si es el mismo
        // usuario no cambió nada (rol incluido); marcar cargando desmontaría
        // todo el panel y se perdería el estado de la pantalla (carrito del
        // POS, ediciones a medias, modales abiertos).
        if (
          event === 'SIGNED_IN' &&
          session &&
          session.user.id === usuarioIdRef.current
        ) {
          setEstado((prev) => ({ ...prev, session }));
          return;
        }
        setEstado((prev) => ({ ...prev, cargando: true }));
        cargar(session);
      },
    );

    return () => {
      activo = false;
      subscripcion.subscription.unsubscribe();
    };
  }, []);

  return estado;
}
