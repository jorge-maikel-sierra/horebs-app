'use client';

import { useEffect, useState, type FormEvent } from 'react';
import RequireRol from '@/components/RequireRol';
import { adminFetch } from '@/lib/admin-fetch';
import { ETIQUETA_ROL, type Rol } from '@/lib/use-rol';
import ModalConfirmar from '@/components/ModalConfirmar';
import {
  BOTON_PRINCIPAL,
  BOTON_TEXTO,
  LISTA,
  PAGINA,
  TARJETA,
  claseCampo,
} from '@/components/formulario/estilos';
import EncabezadoPagina from '@/components/panel/EncabezadoPagina';
import CargandoSkeleton from '@/components/CargandoSkeleton';
import { leerErrorApi } from '@/lib/error-api';
import { formatFecha } from '@/lib/formato';
import type { Permisos } from '@/lib/areas-panel';
import AccesosModal from '@/components/usuarios/AccesosModal';
import RegistroCambios from '@/components/usuarios/RegistroCambios';

const ALCANCE_ROL: Record<Rol, string> = {
  admin: 'Entra a todo el panel, incluidos precios, informes y usuarios.',
  empleado: 'Caja, pedidos, cocina, domicilios, mensajes y clientes.',
  mesero: 'Solo las mesas: toma pedidos, los manda a cocina y ve cómo van. No cobra ni cambia precios.',
  cocina: 'Solo la cola de la cocina: qué se prepara y marcar "al horno" y "listo". No ve precios, clientes ni teléfonos.',
  domiciliario:
    'Solo sus entregas: dirección, teléfono, qué lleva y cuánto cobra. Entra con el mismo correo en que recibía los domicilios.',
};

type UsuarioStaff = {
  id: string;
  email: string;
  rol: Rol;
  cedula: string | null;
  created_at: string;
  activo: boolean;
  permisos: Permisos;
};

function UsuariosInterno() {
  const [usuarios, setUsuarios] = useState<UsuarioStaff[]>([]);
  const [cargando, setCargando] = useState(true);
  const [email, setEmail] = useState('');
  const [cedula, setCedula] = useState('');
  const [rolNuevo, setRolNuevo] = useState<Rol>('empleado');
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [aQuitar, setAQuitar] = useState<UsuarioStaff | null>(null);
  const [quitando, setQuitando] = useState(false);
  const [deAccesos, setDeAccesos] = useState<UsuarioStaff | null>(null);
  const [aSuspender, setASuspender] = useState<UsuarioStaff | null>(null);
  const [suspendiendo, setSuspendiendo] = useState(false);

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

  async function cambiarActivo(u: UsuarioStaff) {
    setSuspendiendo(true);
    setError(null);
    const res = await adminFetch(`/admin/usuarios/${u.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ activo: !u.activo }),
    }).catch(() => null);
    if (!res?.ok) {
      setError(res ? await leerErrorApi(res, 'No se pudo cambiar el acceso.') : 'Sin conexión. Inténtalo de nuevo.');
    }
    setSuspendiendo(false);
    setASuspender(null);
    await cargarUsuarios();
  }

  async function quitar(id: string) {
    setQuitando(true);
    setError(null);
    const res = await adminFetch(`/admin/usuarios/${id}`, { method: 'DELETE' }).catch(() => null);
    if (!res?.ok) {
      setError(res ? await leerErrorApi(res, 'No se pudo quitar el acceso.') : 'Sin conexión. Inténtalo de nuevo.');
    }
    setQuitando(false);
    setAQuitar(null);
    await cargarUsuarios();
  }

  return (
    <div className={PAGINA}>
      <EncabezadoPagina titulo="Usuarios" detalle="Quién puede entrar al panel y qué puede hacer." />

      <section className="mt-5">
        {cargando ? (
          <CargandoSkeleton filas={4} />
        ) : usuarios.length === 0 ? (
          <p className="text-apoyo text-tinta-2">Todavía nadie más puede entrar al panel.</p>
        ) : (
          <ul className={LISTA}>
            {usuarios.map((u) => (
              <li key={u.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-3 sm:py-3 sm:pr-2 sm:pl-5">
                <div className="min-w-0 sm:flex-1">
                  <p className="break-all text-titular sm:break-normal sm:truncate">{u.email}</p>
                  <p className="text-nota text-tinta-2">
                    {ETIQUETA_ROL[u.rol] ?? u.rol}
                    {!u.activo && ' · SUSPENDIDO'}
                    {Object.keys(u.permisos).length > 0 && ` · ${Object.keys(u.permisos).length} ajuste(s)`}
                    {u.cedula && ` · C.C. ${u.cedula}`}
                    {` · desde el ${formatFecha(u.created_at)}`}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-x-1 sm:flex-nowrap">
                  <button type="button" onClick={() => setDeAccesos(u)} className={`${BOTON_TEXTO} shrink-0`}>
                    Accesos
                  </button>
                  <button
                    type="button"
                    onClick={() => (u.activo ? setASuspender(u) : void cambiarActivo(u))}
                    className={`${BOTON_TEXTO} shrink-0`}
                  >
                    {u.activo ? 'Suspender' : 'Reactivar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAQuitar(u)}
                    aria-label={`Quitar acceso a ${u.email}`}
                    className={`${BOTON_TEXTO} shrink-0 !text-peligro`}
                  >
                    Quitar
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <form onSubmit={asignar} className={`${TARJETA} mt-6`}>
        <h2 className="text-titular">Dar acceso</h2>
        <p className="mt-1 text-apoyo text-tinta-2">
          La persona primero crea su cuenta en la página, en Mi cuenta. Después le das acceso aquí con
          el mismo correo.
        </p>
        <div className="mt-4 grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_auto]">
          <label className="text-nota">
            Correo
            <input
              required
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={claseCampo(false)}
            />
          </label>
          <label className="text-nota">
            Cédula (opcional)
            <input
              value={cedula}
              onChange={(e) => setCedula(e.target.value)}
              className={claseCampo(false)}
            />
          </label>
          <label className="text-nota">
            Rol
            <select
              value={rolNuevo}
              onChange={(e) => setRolNuevo(e.target.value as Rol)}
              className={claseCampo(false)}
            >
              {(['domiciliario', 'mesero', 'cocina', 'empleado', 'admin'] as const).map((r) => (
                <option key={r} value={r}>
                  {ETIQUETA_ROL[r]}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" disabled={enviando} className={BOTON_PRINCIPAL}>
            Dar acceso
          </button>
        </div>
        <p aria-live="polite" className="mt-3 text-nota text-tinta-2">
          {ETIQUETA_ROL[rolNuevo]}: {ALCANCE_ROL[rolNuevo]} Para cambiarle el rol a alguien, escribe su
          correo de nuevo.
        </p>
        {error && (
          <p role="alert" className="mt-3 text-apoyo text-peligro">
            {error}
          </p>
        )}
      </form>

      <RegistroCambios />

      {deAccesos && (
        <AccesosModal
          usuarioId={deAccesos.id}
          email={deAccesos.email}
          rol={deAccesos.rol}
          inicial={deAccesos.permisos}
          onCerrar={() => {
            setDeAccesos(null);
            void cargarUsuarios();
          }}
          onCambio={() => undefined}
        />
      )}

      {aSuspender && (
        <ModalConfirmar
          titulo="¿Suspender el acceso?"
          descripcion={`${aSuspender.email} deja de entrar al panel de inmediato, pero conserva su cuenta, su rol y su historial. Puedes reactivarlo cuando quieras.`}
          textoConfirmar="Suspender"
          peligro
          cargando={suspendiendo}
          onConfirmar={() => void cambiarActivo(aSuspender)}
          onCancelar={() => setASuspender(null)}
        />
      )}

      {aQuitar && (
        <ModalConfirmar
          titulo="¿Quitar el acceso?"
          descripcion={`${aQuitar.email} ya no podrá entrar al panel. Su cuenta de cliente se conserva.`}
          textoConfirmar="Quitar acceso"
          peligro
          cargando={quitando}
          onConfirmar={() => void quitar(aQuitar.id)}
          onCancelar={() => setAQuitar(null)}
        />
      )}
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
