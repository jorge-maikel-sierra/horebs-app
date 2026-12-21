'use client';

import { useState } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import { AREAS_PANEL } from '@/lib/areas-panel';
import { BOTON_SECUNDARIO, LISTA, TARJETA } from '@/components/formulario/estilos';
import CargandoSkeleton from '@/components/CargandoSkeleton';

type Registro = {
  id: number;
  actor_email: string | null;
  objetivo_email: string | null;
  accion: string;
  detalle: { rol?: string; area?: string; acceso?: boolean | null };
  created_at: string;
};

const NOMBRE_AREA = new Map<string, string>(AREAS_PANEL.map((a) => [a.id, a.etiqueta]));

function describir(r: Registro): string {
  const quien = r.objetivo_email ?? 'alguien';
  switch (r.accion) {
    case 'rol':
      return `dejó a ${quien} con el rol ${r.detalle.rol ?? ''}`;
    case 'quitar':
      return `quitó el acceso a ${quien}`;
    case 'suspender':
      return `suspendió a ${quien}`;
    case 'reactivar':
      return `reactivó a ${quien}`;
    case 'permiso': {
      const area = NOMBRE_AREA.get(r.detalle.area ?? '') ?? r.detalle.area ?? '';
      const que = r.detalle.acceso === true ? 'le dio' : r.detalle.acceso === false ? 'le quitó' : 'devolvió a su rol';
      return r.detalle.acceso === null ? `${que} el área ${area} de ${quien}` : `${que} a ${quien} el área ${area}`;
    }
    default:
      return `${r.accion} · ${quien}`;
  }
}

const FORMATO = new Intl.DateTimeFormat('es-CO', {
  timeZone: 'America/Bogota',
  dateStyle: 'medium',
  timeStyle: 'short',
});

/** Quién dio, quitó o suspendió un acceso, y cuándo. Se carga solo al abrirlo. */
export default function RegistroCambios() {
  const [registros, setRegistros] = useState<Registro[] | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState(false);

  async function cargar() {
    setCargando(true);
    setError(false);
    const res = await adminFetch('/admin/auditoria-permisos').catch(() => null);
    if (res?.ok) setRegistros(await res.json());
    else setError(true);
    setCargando(false);
  }

  return (
    <section className={`${TARJETA} mt-6`}>
      <h2 className="text-titular">Registro de cambios</h2>
      <p className="mt-1 text-apoyo text-tinta-2">Quién dio, cambió, suspendió o quitó un acceso. Solo lo ve el administrador.</p>
      {registros === null ? (
        <button type="button" onClick={() => void cargar()} disabled={cargando} className={`${BOTON_SECUNDARIO} mt-3`}>
          Ver los últimos cambios
        </button>
      ) : registros.length === 0 ? (
        <p className="mt-3 text-apoyo text-tinta-2">Todavía no hay cambios anotados.</p>
      ) : (
        <ul className={`${LISTA} mt-3`}>
          {registros.map((r) => (
            <li key={r.id} className="px-4 py-3 text-apoyo">
              <span className="text-titular">{r.actor_email ?? 'Alguien'}</span> {describir(r)}
              <span className="block text-nota text-tinta-2">{FORMATO.format(new Date(r.created_at))}</span>
            </li>
          ))}
        </ul>
      )}
      {cargando && <CargandoSkeleton filas={3} />}
      {error && (
        <p role="alert" className="mt-3 text-apoyo text-peligro">
          No se pudo cargar el registro.
        </p>
      )}
    </section>
  );
}
