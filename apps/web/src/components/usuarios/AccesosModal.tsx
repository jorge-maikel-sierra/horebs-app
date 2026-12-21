'use client';

import { useState } from 'react';
import ModalBase from '@/components/ModalBase';
import { adminFetch } from '@/lib/admin-fetch';
import { AREAS_PANEL, type AreaId, type Permisos } from '@/lib/areas-panel';
import { leerErrorApi } from '@/lib/error-api';
import { claseCampo } from '@/components/formulario/estilos';
import { ETIQUETA_ROL, type Rol } from '@/lib/use-rol';

type Opcion = 'rol' | 'dar' | 'quitar';

const A_OPCION = (v: boolean | undefined): Opcion => (v === undefined ? 'rol' : v ? 'dar' : 'quitar');
const A_ACCESO: Record<Opcion, boolean | null> = { rol: null, dar: true, quitar: false };

/** Dar o quitar áreas sueltas a una persona, además de lo que ya le da su rol. */
export default function AccesosModal({
  usuarioId,
  email,
  rol,
  inicial,
  onCerrar,
  onCambio,
}: {
  usuarioId: string;
  email: string;
  rol: Rol;
  inicial: Permisos;
  onCerrar: () => void;
  onCambio: (permisos: Permisos) => void;
}) {
  const [permisos, setPermisos] = useState<Permisos>(inicial);
  const [guardando, setGuardando] = useState<AreaId | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function cambiar(area: AreaId, opcion: Opcion) {
    setGuardando(area);
    setError(null);
    try {
      const res = await adminFetch(`/admin/usuarios/${usuarioId}/permisos/${area}`, {
        method: 'PUT',
        body: JSON.stringify({ acceso: A_ACCESO[opcion] }),
      });
      if (!res.ok) throw new Error(await leerErrorApi(res, 'No se pudo guardar el cambio.'));
      const nuevos = (await res.json()) as Permisos;
      setPermisos(nuevos);
      onCambio(nuevos);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sin conexión. Inténtalo de nuevo.');
    } finally {
      setGuardando(null);
    }
  }

  return (
    <ModalBase
      titulo="Accesos"
      subtitulo={`${email} · ${ETIQUETA_ROL[rol]}`}
      cerrarConFondo={false}
      enfocarPrimerCampo={false}
      onCerrar={onCerrar}
    >
      <p className="text-apoyo text-tinta-2">
        &quot;Según su rol&quot; deja lo que ya le toca. &quot;Dar&quot; le abre esa área con lo que hace un
        empleado (lo exclusivo del administrador sigue cerrado). &quot;Quitar&quot; se la cierra aunque su rol la
        tenga. Cada cambio se aplica al instante y queda en el registro.
      </p>
      {rol === 'admin' && (
        <p className="mt-2 text-apoyo text-tinta-2">El administrador siempre entra a todo; estos ajustes no le aplican.</p>
      )}
      <ul className="mt-4 divide-y divide-linea">
        {AREAS_PANEL.map((a) => (
          <li key={a.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:gap-3">
            <div className="min-w-0 sm:flex-1">
              <p className="text-titular">{a.etiqueta}</p>
              <p className="text-nota text-tinta-2">{a.detalle}</p>
            </div>
            <select
              aria-label={`Acceso a ${a.etiqueta}`}
              value={A_OPCION(permisos[a.id])}
              disabled={guardando !== null || rol === 'admin'}
              onChange={(e) => void cambiar(a.id, e.target.value as Opcion)}
              className={`${claseCampo(false)} !mt-0 w-full shrink-0 sm:w-44`}
            >
              <option value="rol">Según su rol</option>
              <option value="dar">Dar</option>
              <option value="quitar">Quitar</option>
            </select>
          </li>
        ))}
      </ul>
      {error && (
        <p role="alert" className="mt-3 text-apoyo text-peligro">
          {error}
        </p>
      )}
    </ModalBase>
  );
}
