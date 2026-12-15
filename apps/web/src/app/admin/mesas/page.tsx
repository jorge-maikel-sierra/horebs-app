'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';
import { formatPrecio } from '@/lib/formato';
import { useAviso } from '@/lib/use-aviso';
import { useRol } from '@/lib/use-rol';
import AvisoFlotante from '@/components/AvisoFlotante';
import CargandoSkeleton from '@/components/CargandoSkeleton';

type Mesa = {
  id: string;
  nombre: string;
  capacidad: number;
  ocupacion: { pedido_id: string; total: number; created_at: string } | null;
};

const MIN_MS = 60_000;

function minutos(iso: string): number {
  return Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / MIN_MS));
}

function Sillas() {
  return <span aria-hidden="true" className="mx-auto block h-1.5 w-1/3 rounded-full bg-zinc-300 dark:bg-zinc-600" />;
}

function BotonMesa({ m, esAdmin, onQuitar }: { m: Mesa; esAdmin: boolean; onQuitar: () => void }) {
  const ocupada = m.ocupacion !== null;
  return (
    <div className="min-w-0 space-y-1.5">
      <Sillas />
      <div
        className={`flex min-h-32 flex-col items-center justify-center rounded-2xl border-2 px-2 py-4 text-center ${
          ocupada
            ? 'border-amber-400 bg-amber-50 text-amber-950 dark:border-amber-500 dark:bg-amber-950/40 dark:text-amber-100'
            : 'border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-100'
        }`}
      >
        <strong className="block max-w-full truncate text-xl">{m.nombre}</strong>
        {m.ocupacion ? (
          <>
            <span className="mt-1 text-base font-bold tabular-nums">{formatPrecio(m.ocupacion.total)}</span>
            <span className="text-xs opacity-80">
              {minutos(m.ocupacion.created_at)} min · #{m.ocupacion.pedido_id.slice(0, 8)}
            </span>
          </>
        ) : (
          <>
            <span className="mt-1 text-base font-semibold">Disponible</span>
            <span className="text-xs opacity-80">{m.capacidad} personas</span>
            {esAdmin && (
              <button type="button" onClick={onQuitar} className="mt-1 text-[11px] font-semibold underline opacity-70 hover:opacity-100">
                Quitar mesa
              </button>
            )}
          </>
        )}
      </div>
      <Sillas />
    </div>
  );
}

function Leyenda() {
  const pill = 'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold';
  return (
    <div className="flex gap-2">
      <span className={`${pill} bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300`}>
        <span className="h-2 w-2 rounded-full bg-emerald-600" />Libre
      </span>
      <span className={`${pill} bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300`}>
        <span className="h-2 w-2 rounded-full bg-amber-600" />Ocupada
      </span>
    </div>
  );
}

export default function MesasPage() {
  const { aviso, mostrar } = useAviso();
  const { rol } = useRol();
  const [mesas, setMesas] = useState<Mesa[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nombre, setNombre] = useState('');
  const [capacidad, setCapacidad] = useState('4');
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    try {
      const res = await adminFetch('/admin/mesas');
      if (!res.ok) throw new Error(await leerErrorApi(res, 'No se pudieron cargar las mesas.'));
      setMesas(await res.json());
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido.');
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void cargar();
    const t = setInterval(() => void cargar(), 20_000);
    return () => clearInterval(t);
  }, [cargar]);

  async function agregar(e: FormEvent) {
    e.preventDefault();
    setGuardando(true);
    try {
      const res = await adminFetch('/admin/mesas', {
        method: 'POST',
        body: JSON.stringify({ nombre: nombre.trim(), capacidad: Number(capacidad) || 4 }),
      });
      if (!res.ok) throw new Error(await leerErrorApi(res, 'No se pudo agregar la mesa.'));
      setNombre('');
      await cargar();
      mostrar('Mesa agregada');
    } catch (err) {
      mostrar(err instanceof Error ? err.message : 'No se pudo agregar la mesa.');
    } finally {
      setGuardando(false);
    }
  }

  async function quitar(m: Mesa) {
    const res = await adminFetch(`/admin/mesas/${m.id}`, { method: 'DELETE' });
    if (!res.ok) return mostrar(await leerErrorApi(res, 'No se pudo quitar la mesa.'));
    await cargar();
    mostrar('Mesa quitada');
  }

  const ocupadas = mesas?.filter((m) => m.ocupacion).length ?? 0;

  return (
    <div className="flex-1 bg-[color:var(--pos-fondo)] p-4 text-[color:var(--pos-texto)] sm:p-6 lg:p-8">
      <h1 className="text-2xl font-bold">Mesas</h1>
      <p className="mt-1 text-sm text-[color:var(--pos-secundario)]">
        Salón principal · {mesas?.length ?? 0} mesas, {ocupadas} ocupadas. En el punto de venta elige
        “Mesa” y escribe el número para ocuparla.
      </p>
      {error && (
        <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-400">
          {error}
        </p>
      )}
      {mesas === null && !error && <CargandoSkeleton filas={3} />}
      {mesas?.length === 0 && (
        <p className="mt-6 text-sm text-[color:var(--pos-secundario)]">Todavía no hay mesas. Agrega la primera abajo.</p>
      )}
      <section className="mt-4 rounded-2xl border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold">Plano del salón</h2>
          <Leyenda />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-x-5 gap-y-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
          {mesas?.map((m) => (
            <BotonMesa key={m.id} m={m} esAdmin={rol === 'admin'} onQuitar={() => quitar(m)} />
          ))}
        </div>
      </section>
      {rol === 'admin' && (
        <form onSubmit={agregar} className="mt-6 flex items-end gap-2 sm:gap-3">
          <label className="min-w-0 flex-1 text-xs font-semibold text-[color:var(--pos-secundario)] sm:max-w-40">
            Nombre
            <input
              required
              value={nombre}
              maxLength={40}
              placeholder="Mesa 9"
              onChange={(e) => setNombre(e.target.value)}
              className="mt-1 block h-11 w-full rounded-lg border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] px-3 text-sm font-normal text-[color:var(--pos-texto)]"
            />
          </label>
          <label className="w-20 shrink-0 text-xs font-semibold text-[color:var(--pos-secundario)] sm:w-24">
            Personas
            <input
              inputMode="numeric"
              value={capacidad}
              onChange={(e) => setCapacidad(e.target.value.replace(/\D/g, ''))}
              className="mt-1 block h-11 w-full rounded-lg border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] px-3 text-sm font-normal text-[color:var(--pos-texto)]"
            />
          </label>
          <button
            type="submit"
            disabled={guardando}
            className="btn-press h-11 shrink-0 rounded-lg bg-[color:var(--pos-primario)] px-3 text-sm sm:px-5 font-bold text-white disabled:opacity-60"
          >
            Agregar mesa
          </button>
        </form>
      )}
      <AvisoFlotante aviso={aviso} />
    </div>
  );
}
