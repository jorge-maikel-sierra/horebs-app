'use client';

import { useEffect, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

export type Rol = 'admin' | 'empleado' | 'mesero' | 'domiciliario';

export const ETIQUETA_ROL: Record<Rol, string> = {
  admin: 'Administrador',
  empleado: 'Empleado',
  mesero: 'Mesero',
  domiciliario: 'Domiciliario',
};

type EstadoRol = {
  cargando: boolean;
  session: Session | null;
  rol: Rol | null;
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
  });
  const usuarioIdRef = useRef<string | null>(null);

  useEffect(() => {
    let activo = true;

    async function cargar(session: Session | null) {
      usuarioIdRef.current = session?.user.id ?? null;
      if (!session) {
        if (activo) setEstado({ cargando: false, session: null, rol: null });
        return;
      }
      const { data } = await supabase
        .from('perfiles_staff')
        .select('rol')
        .eq('id', session.user.id)
        .maybeSingle();
      if (activo) {
        setEstado({
          cargando: false,
          session,
          rol: (data?.rol as Rol | undefined) ?? null,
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
