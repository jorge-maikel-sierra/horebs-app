'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import RequireRol from '@/components/RequireRol';
import { adminFetch } from '@/lib/admin-fetch';
import { formatPrecio } from '@/lib/formato';
import { formatearFechaCorta } from '@/lib/semana';
import CargandoSkeleton from '@/components/CargandoSkeleton';
import ModalBase from '@/components/ModalBase';
import { leerErrorApi } from '@/lib/error-api';

type Empleado = {
  id: string;
  nombre: string;
  apellido: string | null;
  cedula: string | null;
  cargo: string | null;
  telefono: string | null;
  correo: string | null;
  usuario_id: string | null;
  monto_semanal: number;
  dias_esperados_semana: number;
  activo: boolean;
};

type UsuarioStaff = {
  id: string;
  email: string;
  rol: 'admin' | 'empleado';
};

type SemanaHistorico = {
  id: string;
  semana_inicio: string;
  semana_fin: string;
  estado: 'en_curso' | 'liquidada';
  neto_pagar: number;
};

type FormEmpleado = {
  nombre: string;
  apellido: string;
  cedula: string;
  cargo: string;
  telefono: string;
  correo: string;
  usuario_id: string;
  monto_semanal: string;
  dias_esperados_semana: string;
};

const FORM_VACIO: FormEmpleado = {
  nombre: '',
  apellido: '',
  cedula: '',
  cargo: '',
  telefono: '',
  correo: '',
  usuario_id: '',
  monto_semanal: '',
  dias_esperados_semana: '6',
};

function nombreCompleto(emp: Empleado) {
  return [emp.nombre, emp.apellido].filter(Boolean).join(' ');
}

function CamposPersonalYPago({
  form,
  onChange,
  usuariosVinculables,
}: {
  form: FormEmpleado;
  onChange: (form: FormEmpleado) => void;
  usuariosVinculables: UsuarioStaff[];
}) {
  return (
    <>
      <div className="col-span-full">
        <p className="text-xs font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
          Datos personales
        </p>
      </div>
      <div>
        <label className="block text-sm font-medium">Nombre</label>
        <input
          required
          value={form.nombre}
          onChange={(e) => onChange({ ...form, nombre: e.target.value })}
          className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
        />
      </div>
      <div>
        <label className="block text-sm font-medium">Apellido</label>
        <input
          value={form.apellido}
          onChange={(e) => onChange({ ...form, apellido: e.target.value })}
          className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
        />
      </div>
      <div>
        <label className="block text-sm font-medium">Cédula</label>
        <input
          value={form.cedula}
          onChange={(e) => onChange({ ...form, cedula: e.target.value })}
          className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
        />
      </div>
      <div>
        <label className="block text-sm font-medium">Teléfono</label>
        <input
          type="tel"
          value={form.telefono}
          onChange={(e) => onChange({ ...form, telefono: e.target.value })}
          className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
        />
      </div>
      <div>
        <label className="block text-sm font-medium">Correo electrónico</label>
        <input
          type="email"
          value={form.correo}
          onChange={(e) => onChange({ ...form, correo: e.target.value })}
          className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
        />
      </div>
      <div>
        <label className="block text-sm font-medium">Cargo</label>
        <input
          value={form.cargo}
          onChange={(e) => onChange({ ...form, cargo: e.target.value })}
          className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
        />
      </div>

      <div className="col-span-full mt-2">
        <p className="text-xs font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
          Datos de pago
        </p>
      </div>
      <div>
        <label className="block text-sm font-medium">Monto semanal</label>
        <input
          required
          type="number"
          min="1"
          value={form.monto_semanal}
          onChange={(e) => onChange({ ...form, monto_semanal: e.target.value })}
          className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
        />
      </div>
      <div>
        <label className="block text-sm font-medium">Días esperados por semana</label>
        <input
          required
          type="number"
          min="1"
          max="7"
          value={form.dias_esperados_semana}
          onChange={(e) => onChange({ ...form, dias_esperados_semana: e.target.value })}
          className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
        />
      </div>
      <div>
        <label className="block text-sm font-medium">Cuenta del sistema</label>
        <select
          value={form.usuario_id}
          onChange={(e) => onChange({ ...form, usuario_id: e.target.value })}
          className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 dark:border-zinc-700 dark:bg-zinc-900"
        >
          <option value="">Sin cuenta (no inicia sesión)</option>
          {usuariosVinculables.map((u) => (
            <option key={u.id} value={u.id}>
              {u.email} ({u.rol})
            </option>
          ))}
        </select>
      </div>
    </>
  );
}

function ModalHistorial({ emp, onCerrar }: { emp: Empleado; onCerrar: () => void }) {
  const [semanas, setSemanas] = useState<SemanaHistorico[] | null>(null);

  useEffect(() => {
    adminFetch(`/nomina/empleados/${emp.id}/historico`)
      .then((res) => (res.ok ? res.json() : []))
      .then(setSemanas);
  }, [emp.id]);

  const liquidadas = semanas?.filter((s) => s.estado === 'liquidada') ?? [];

  return (
    <ModalBase titulo="Historial de pagos" subtitulo={nombreCompleto(emp)} ancho="sm" onCerrar={onCerrar}>
      {semanas === null ? (
        <p className="text-sm text-zinc-400">Cargando historial…</p>
      ) : liquidadas.length === 0 ? (
        <p className="text-sm text-zinc-500 dark:text-zinc-400">Todavía no hay semanas liquidadas.</p>
      ) : (
        <ul className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {liquidadas.map((s) => (
            <li key={s.id} className="flex items-center justify-between py-2.5 text-sm">
              <span className="text-zinc-600 dark:text-zinc-400">
                {formatearFechaCorta(s.semana_inicio)} – {formatearFechaCorta(s.semana_fin)}
              </span>
              <span className="font-medium text-zinc-900 dark:text-zinc-50">{formatPrecio(s.neto_pagar)}</span>
            </li>
          ))}
        </ul>
      )}
    </ModalBase>
  );
}

function ModalConfirmarDesactivar({
  emp,
  onConfirmar,
  onCerrar,
}: {
  emp: Empleado;
  onConfirmar: () => Promise<void>;
  onCerrar: () => void;
}) {
  const [enviando, setEnviando] = useState(false);

  async function confirmar() {
    setEnviando(true);
    try {
      await onConfirmar();
    } finally {
      setEnviando(false);
    }
  }

  return (
    <ModalBase
      titulo="¿Desactivar trabajador?"
      ancho="sm"
      bloqueado={enviando}
      enfocarPrimerCampo={false}
      onCerrar={onCerrar}
      pie={
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onCerrar}
            disabled={enviando}
            className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={confirmar}
            disabled={enviando}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
          >
            {enviando ? 'Desactivando…' : 'Desactivar'}
          </button>
        </div>
      }
    >
      <p className="text-sm text-zinc-600 dark:text-zinc-300">
        <strong>{nombreCompleto(emp)}</strong> dejará de aparecer en la nómina semanal. Sus semanas
        liquidadas se conservan y puedes volver a activarlo cuando quieras.
      </p>
    </ModalBase>
  );
}

function FilaEmpleado({
  emp,
  usuariosVinculables,
  onCambio,
}: {
  emp: Empleado;
  usuariosVinculables: UsuarioStaff[];
  onCambio: () => void;
}) {
  const [editando, setEditando] = useState(false);
  const [historialAbierto, setHistorialAbierto] = useState(false);
  const [confirmandoDesactivar, setConfirmandoDesactivar] = useState(false);
  const [form, setForm] = useState<FormEmpleado>(() => empleadoAForm(emp));
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  function abrirEdicion() {
    setForm(empleadoAForm(emp));
    setError(null);
    setEditando(true);
  }

  async function guardar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setEnviando(true);
    try {
      const res = await adminFetch(`/nomina/empleados/${emp.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          nombre: form.nombre,
          apellido: form.apellido || undefined,
          cedula: form.cedula || undefined,
          cargo: form.cargo || undefined,
          telefono: form.telefono || undefined,
          correo: form.correo || undefined,
          usuario_id: form.usuario_id || null,
          monto_semanal: Number(form.monto_semanal),
          dias_esperados_semana: Number(form.dias_esperados_semana),
        }),
      });
      if (!res.ok) {
        throw new Error(
          await leerErrorApi(res, 'No se pudo guardar el trabajador.'),
        );
      }
      setEditando(false);
      await onCambio();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el trabajador.');
    } finally {
      setEnviando(false);
    }
  }

  async function desactivar() {
    await adminFetch(`/nomina/empleados/${emp.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ activo: false }),
    });
    setConfirmandoDesactivar(false);
    await onCambio();
  }

  async function activar() {
    await adminFetch(`/nomina/empleados/${emp.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ activo: true }),
    });
    await onCambio();
  }

  return (
    <li className={`rounded-lg border border-zinc-200 dark:border-zinc-800 ${emp.activo ? '' : 'opacity-60'}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 p-3">
        <div className="min-w-0">
          <p className="font-medium text-zinc-900 dark:text-zinc-50">
            {nombreCompleto(emp)}
            {!emp.activo && ' (inactivo)'}
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {emp.cargo && `${emp.cargo} · `}
            {formatPrecio(emp.monto_semanal)}/semana · {emp.dias_esperados_semana} días esperados
            {emp.usuario_id && ' · con cuenta en el sistema'}
          </p>
          {(emp.telefono || emp.correo) && (
            <p className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-accent-ink">
              {emp.telefono && (
                <a href={`tel:${emp.telefono}`} className="hover:underline">
                  {emp.telefono}
                </a>
              )}
              {emp.correo && (
                <a href={`mailto:${emp.correo}`} className="hover:underline">
                  {emp.correo}
                </a>
              )}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <button
            type="button"
            onClick={() => setHistorialAbierto(true)}
            className="text-zinc-500 hover:underline dark:text-zinc-400"
          >
            Historial
          </button>
          <button type="button" onClick={abrirEdicion} className="text-zinc-500 hover:underline dark:text-zinc-400">
            Editar
          </button>
          {emp.activo ? (
            <button type="button" onClick={() => setConfirmandoDesactivar(true)} className="text-red-600 hover:underline dark:text-red-400">
              Desactivar
            </button>
          ) : (
            <button type="button" onClick={activar} className="text-accent-ink hover:underline">
              Activar
            </button>
          )}
        </div>
      </div>

      {editando && (
        <ModalBase
          titulo="Editar trabajador"
          subtitulo={nombreCompleto(emp)}
          ancho="lg"
          cerrarConFondo={false}
          bloqueado={enviando}
          onCerrar={() => setEditando(false)}
          pie={
            <div className="flex flex-wrap items-center justify-end gap-2">
              {error && <p className="mr-auto text-sm text-red-600 dark:text-red-400">{error}</p>}
              <button
                type="button"
                onClick={() => setEditando(false)}
                disabled={enviando}
                className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Cancelar
              </button>
              <button
                type="submit"
                form={`form-editar-${emp.id}`}
                disabled={enviando}
                className="rounded-lg bg-brand-orange px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
              >
                {enviando ? 'Guardando…' : 'Guardar cambios'}
              </button>
            </div>
          }
        >
          <form
            id={`form-editar-${emp.id}`}
            onSubmit={guardar}
            className="grid grid-cols-1 gap-3 sm:grid-cols-2"
          >
            <CamposPersonalYPago form={form} onChange={setForm} usuariosVinculables={usuariosVinculables} />
          </form>
        </ModalBase>
      )}

      {historialAbierto && <ModalHistorial emp={emp} onCerrar={() => setHistorialAbierto(false)} />}

      {confirmandoDesactivar && (
        <ModalConfirmarDesactivar
          emp={emp}
          onConfirmar={desactivar}
          onCerrar={() => setConfirmandoDesactivar(false)}
        />
      )}
    </li>
  );
}

function empleadoAForm(emp: Empleado): FormEmpleado {
  return {
    nombre: emp.nombre,
    apellido: emp.apellido ?? '',
    cedula: emp.cedula ?? '',
    cargo: emp.cargo ?? '',
    telefono: emp.telefono ?? '',
    correo: emp.correo ?? '',
    usuario_id: emp.usuario_id ?? '',
    monto_semanal: String(emp.monto_semanal),
    dias_esperados_semana: String(emp.dias_esperados_semana),
  };
}

function EmpleadosInterno() {
  const [empleados, setEmpleados] = useState<Empleado[]>([]);
  const [usuarios, setUsuarios] = useState<UsuarioStaff[]>([]);
  const [cargando, setCargando] = useState(true);
  const [mostrarForm, setMostrarForm] = useState(false);
  const [form, setForm] = useState<FormEmpleado>(FORM_VACIO);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function cargar() {
    setCargando(true);
    const [resEmpleados, resUsuarios] = await Promise.all([
      adminFetch('/nomina/empleados'),
      adminFetch('/admin/usuarios'),
    ]);
    if (resEmpleados.ok) setEmpleados(await resEmpleados.json());
    if (resUsuarios.ok) setUsuarios(await resUsuarios.json());
    setCargando(false);
  }

  useEffect(() => {
    cargar();
  }, []);

  const usuariosVinculables = usuarios.filter((u) => !empleados.some((e) => e.usuario_id === u.id));

  async function crear(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setEnviando(true);
    try {
      const res = await adminFetch('/nomina/empleados', {
        method: 'POST',
        body: JSON.stringify({
          nombre: form.nombre,
          apellido: form.apellido || undefined,
          cedula: form.cedula || undefined,
          cargo: form.cargo || undefined,
          telefono: form.telefono || undefined,
          correo: form.correo || undefined,
          usuario_id: form.usuario_id || undefined,
          monto_semanal: Number(form.monto_semanal),
          dias_esperados_semana: Number(form.dias_esperados_semana),
        }),
      });
      if (!res.ok) {
        throw new Error(
          await leerErrorApi(res, 'No se pudo crear el trabajador.'),
        );
      }
      setForm(FORM_VACIO);
      setMostrarForm(false);
      await cargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo crear el trabajador.');
    } finally {
      setEnviando(false);
    }
  }

  const activos = empleados.filter((e) => e.activo);
  const inactivos = empleados.filter((e) => !e.activo);

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/admin/nomina"
          className="inline-flex h-10 items-center rounded-lg border border-zinc-300 px-3 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          ← Volver a nómina
        </Link>
        <button
          type="button"
          onClick={() => {
            setError(null);
            setMostrarForm(true);
          }}
          className="inline-flex h-10 items-center rounded-lg bg-brand-orange px-3 text-sm font-semibold text-white hover:opacity-90"
        >
          + Nuevo trabajador
        </button>
      </div>
      <h1 className="sr-only mt-4 text-3xl font-semibold text-zinc-900 sm:not-sr-only dark:text-zinc-50">
        Trabajadores
      </h1>

      {mostrarForm && (
        <ModalBase
          titulo="Nuevo trabajador"
          ancho="lg"
          cerrarConFondo={false}
          bloqueado={enviando}
          onCerrar={() => setMostrarForm(false)}
          pie={
            <div className="flex flex-wrap items-center justify-end gap-2">
              {error && <p className="mr-auto text-sm text-red-600 dark:text-red-400">{error}</p>}
              <button
                type="button"
                onClick={() => setMostrarForm(false)}
                disabled={enviando}
                className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Cancelar
              </button>
              <button
                type="submit"
                form="form-nuevo-trabajador"
                disabled={enviando}
                className="rounded-lg bg-brand-orange px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
              >
                {enviando ? 'Creando…' : 'Crear trabajador'}
              </button>
            </div>
          }
        >
          <form id="form-nuevo-trabajador" onSubmit={crear} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <CamposPersonalYPago form={form} onChange={setForm} usuariosVinculables={usuariosVinculables} />
          </form>
        </ModalBase>
      )}

      <div className="mt-4 space-y-6 sm:mt-8">
        {cargando ? (
          <CargandoSkeleton filas={4} />
        ) : empleados.length === 0 ? (
          <p className="text-sm text-zinc-500 dark:text-zinc-400">Todavía no hay trabajadores registrados.</p>
        ) : (
          <>
            <ul className="space-y-2">
              {activos.map((emp) => (
                <FilaEmpleado key={emp.id} emp={emp} usuariosVinculables={usuariosVinculables} onCambio={cargar} />
              ))}
            </ul>
            {inactivos.length > 0 && (
              <div>
                <p className="text-xs font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
                  Inactivos
                </p>
                <ul className="mt-2 space-y-2">
                  {inactivos.map((emp) => (
                    <FilaEmpleado
                      key={emp.id}
                      emp={emp}
                      usuariosVinculables={usuariosVinculables}
                      onCambio={cargar}
                    />
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

export default function EmpleadosPage() {
  return (
    <RequireRol roles={['admin']}>
      <EmpleadosInterno />
    </RequireRol>
  );
}
