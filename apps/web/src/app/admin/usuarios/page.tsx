'use client';

import { useEffect, useState, type FormEvent } from 'react';
import RequireRol from '@/components/RequireRol';
import { adminFetch } from '@/lib/admin-fetch';
import type { Rol } from '@/lib/use-rol';
import CargandoSkeleton from '@/components/CargandoSkeleton';
import { leerErrorApi } from '@/lib/error-api';
import { formatFecha } from '@/lib/formato';

type UsuarioStaff = {
  id: string;
  email: string;
  rol: Rol;
  cedula: string | null;
  created_at: string;
};

function UsuariosInterno() {
  const [usuarios, setUsuarios] = useState<UsuarioStaff[]>([]);
  const [cargando, setCargando] = useState(true);
  const [email, setEmail] = useState('');
  const [cedula, setCedula] = useState('');
  const [rolNuevo, setRolNuevo] = useState<Rol>('empleado');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function cargarUsuarios() {
    setCargando(true);
    const res = await adminFetch('/admin/usuarios');
    if (res.ok) setUsuarios(await res.json());
    setCargando(false);
  }

  useEffect(() => {
    cargarUsuarios();
  }, []);

  async function asignar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setEnviando(true);
    try {
      const res = await adminFetch('/admin/usuarios', {
        method: 'POST',
        body: JSON.stringify({ email, rol: rolNuevo, cedula: cedula || undefined }),
      });
      if (!res.ok) {
        throw new Error(await leerErrorApi(res, 'No se pudo asignar el rol.'));
      }
      setEmail('');
      setCedula('');
      await cargarUsuarios();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudo asignar el rol.',
      );
    } finally {
      setEnviando(false);
    }
  }

  async function quitar(id: string) {
    await adminFetch(`/admin/usuarios/${id}`, { method: 'DELETE' });
    await cargarUsuarios();
  }

  const CAMPO =
    'mt-1 h-11 w-full rounded-lg border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] px-3 text-sm text-[color:var(--pos-texto)]';
  const COLUMNAS =
    'md:grid md:grid-cols-[minmax(0,2.4fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] md:items-center md:gap-4';
  return (
    <div className="flex-1 bg-[color:var(--pos-fondo)] p-4 text-[color:var(--pos-texto)] sm:p-6 lg:p-8">
      <h1 className="text-2xl font-bold">Usuarios</h1>
      <p className="mt-1 text-sm text-[color:var(--pos-secundario)]">
        Quién puede entrar al panel y con qué rol.
      </p>

      <form
        onSubmit={asignar}
        className="mt-4 rounded-2xl border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] p-4"
      >
        <div className="flex flex-wrap items-end gap-3">
          <div className="min-w-[14rem] flex-[2]">
            <label className="block text-sm font-semibold">Email</label>
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={CAMPO}
            />
          </div>
          <div className="min-w-[10rem] flex-1">
            <label className="block text-sm font-semibold">Cédula (opcional)</label>
            <input value={cedula} onChange={(e) => setCedula(e.target.value)} className={CAMPO} />
          </div>
          <div className="min-w-[9rem]">
            <label className="block text-sm font-semibold">Rol</label>
            <select
              value={rolNuevo}
              onChange={(e) => setRolNuevo(e.target.value as Rol)}
              className={CAMPO}
            >
              <option value="empleado">Empleado</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={enviando}
            className="btn-press h-11 rounded-lg bg-[color:var(--pos-primario)] px-5 text-sm font-bold text-white hover:bg-[color:var(--pos-primario-hover)] disabled:opacity-50"
          >
            Asignar
          </button>
        </div>
        {error && <p className="mt-2 text-sm text-red-600 dark:text-red-400">{error}</p>}
        <p className="mt-2 text-xs text-[color:var(--pos-secundario)]">
          La persona tiene que haberse registrado antes en /cuenta — recién ahí
          se le puede asignar un rol.
        </p>
      </form>

      <div className="mt-4">
        {cargando ? (
          <CargandoSkeleton filas={4} />
        ) : usuarios.length === 0 ? (
          <p className="text-sm text-[color:var(--pos-secundario)]">
            Todavía no hay usuarios con rol asignado.
          </p>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)]">
            <div
              aria-hidden="true"
              className={`hidden border-b border-[color:var(--pos-borde)] px-4 py-3 text-sm font-bold text-[color:var(--pos-secundario)] md:grid ${COLUMNAS}`}
            >
              <span>Usuario</span>
              <span>Rol</span>
              <span>Cédula</span>
              <span>Alta</span>
              <span>Acciones</span>
            </div>
            <ul>
              {usuarios.map((u) => (
                <li
                  key={u.id}
                  className={`flex flex-col gap-2 border-t border-[color:var(--pos-borde)] px-4 py-3.5 first:border-t-0 ${COLUMNAS}`}
                >
                  <p className="min-w-0 truncate font-bold">{u.email}</p>
                  <span
                    className={`w-fit rounded-full px-2.5 py-1 text-xs font-bold capitalize ${
                      u.rol === 'admin'
                        ? 'bg-[color:var(--pos-suave)] text-[color:var(--pos-primario)]'
                        : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                    }`}
                  >
                    {u.rol}
                  </span>
                  <p className="text-sm text-[color:var(--pos-secundario)]">
                    {u.cedula ? `C.C. ${u.cedula}` : '—'}
                  </p>
                  <p className="text-sm text-[color:var(--pos-secundario)]">
                    {formatFecha(u.created_at)}
                  </p>
                  <div>
                    <button
                      type="button"
                      onClick={() => quitar(u.id)}
                      className="btn-press min-h-10 rounded-lg border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] px-4 text-sm font-semibold text-red-600 hover:bg-[color:var(--pos-suave)] dark:text-red-400"
                    >
                      Quitar
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}

export default function UsuariosPage() {
  return (
    <RequireRol roles={['admin']}>
      <UsuariosInterno />
    </RequireRol>
  );
}
