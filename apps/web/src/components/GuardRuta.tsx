'use client';

import { useEffect, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { inicioDe, rutaPermitida } from '@/lib/admin-navegacion';
import { useRol } from '@/lib/use-rol';

/** Lleva a cada rol a su inicio si abre una pantalla del panel que no es suya. */
export default function GuardRuta({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { cargando, rol, permisos } = useRol();
  const permitida = rutaPermitida(rol, pathname, permisos);

  useEffect(() => {
    if (!cargando && !permitida) router.replace(inicioDe(rol));
  }, [cargando, permitida, rol, router]);

  // Sin el rol resuelto no se monta nada: la pantalla pediría datos ajenos.
  if (cargando || !permitida) return null;
  return <>{children}</>;
}
