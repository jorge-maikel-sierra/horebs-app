'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import EstacionShell from '@/components/pos/estacion/EstacionShell';
import type { TurnoDto } from '@/lib/pos/turno';

/**
 * Pone una pantalla del panel dentro de la estación: el menú del POS sigue
 * a la vista y quien vende no sale a otra interfaz.
 */
export default function PaginaEstacion({ titulo, children }: { titulo: string; children: ReactNode }) {
  const [turno, setTurno] = useState<TurnoDto | null>(null);
  useEffect(() => {
    adminFetch('/turnos/actual')
      .then(async (res) => {
        if (res.ok) setTurno(((await res.json()) as { turno: TurnoDto | null }).turno);
      })
      .catch(() => undefined);
  }, []);
  return (
    <EstacionShell titulo={titulo} turno={turno}>
      <div className="h-full overflow-y-auto">{children}</div>
    </EstacionShell>
  );
}
