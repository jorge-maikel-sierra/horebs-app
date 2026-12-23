'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';
import { formatPrecio } from '@/lib/formato';
import { useAviso } from '@/lib/use-aviso';
import { useRol } from '@/lib/use-rol';
import AvisoFlotante from '@/components/AvisoFlotante';
import CargandoSkeleton from '@/components/CargandoSkeleton';
import EstadoVacio from '@/components/EstadoVacio';
import ModalConfirmar from '@/components/ModalConfirmar';
import {
  BOTON_PRINCIPAL,
  BOTON_REDONDO,
  CAMPO,
  PAGINA,
  TARJETA,
} from '@/components/formulario/estilos';
import EncabezadoPagina from '@/components/panel/EncabezadoPagina';
import MesasSalon from '@/components/salon/MesasSalon';
import Icono from '@/components/tienda/Icono';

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

function TarjetaMesa({ m, onQuitar }: { m: Mesa; onQuitar?: () => void }) {
  return (
    <li
      className={`flex min-h-32 flex-col rounded-tarjeta p-4 ${m.ocupacion ? 'bg-aviso-suave text-aviso' : 'bg-superficie'}`}
    >
      <div className="-mt-2 -mr-2 flex min-h-11 items-center justify-between gap-1">
        <h2 className="min-w-0 truncate text-titular">{m.nombre}</h2>
        {!m.ocupacion && onQuitar && (
          <button type="button" onClick={onQuitar} aria-label={`Quitar ${m.nombre}`} className={BOTON_REDONDO}>
            <Icono nombre="quitar" tamano={18} />
          </button>
        )}
      </div>
      {m.ocupacion ? (
        <p className="mt-auto">
          <span className="block text-titulo-hoja tabular-nums">
            {formatPrecio(m.ocupacion.total)}
          </span>
          <span className="text-nota tabular-nums">
            Ocupada hace {minutos(m.ocupacion.created_at)} min · #
            {m.ocupacion.pedido_id.slice(0, 8)}
          </span>
        </p>
      ) : (
        <p className="mt-auto">
          <span className="block text-apoyo text-exito">Libre</span>
          <span className="text-nota text-tinta-2">{m.capacidad} personas</span>
        </p>
      )}
    </li>
  );
}

function MesasCaja() {
  const { aviso, mostrar } = useAviso();
  const { rol } = useRol();
  const [mesas, setMesas] = useState<Mesa[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [nombre, setNombre] = useState('');
  const [capacidad, setCapacidad] = useState('4');
  const [guardando, setGuardando] = useState(false);
  const [aQuitar, setAQuitar] = useState<Mesa | null>(null);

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
    setAQuitar(null);
    const res = await adminFetch(`/admin/mesas/${m.id}`, { method: 'DELETE' });
    if (!res.ok) return mostrar(await leerErrorApi(res, 'No se pudo quitar la mesa.'));
    await cargar();
    mostrar('Mesa quitada');
  }

  const ocupadas = mesas?.filter((m) => m.ocupacion).length ?? 0;

  return (
    <div className={PAGINA}>
      <EncabezadoPagina
        titulo="Mesas"
        detalle={
          mesas?.length ? `${ocupadas} de ${mesas.length} ocupadas` : undefined
        }
      />
      {error && (
        <p role="alert" className="mt-4 text-apoyo text-peligro">
          {error}
        </p>
      )}
      {mesas === null && !error && <CargandoSkeleton filas={3} />}
      {mesas?.length === 0 && <EstadoVacio>Todavía no hay mesas.</EstadoVacio>}
      {mesas && mesas.length > 0 && (
        <>
          <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-5">
            {mesas.map((m) => (
              <TarjetaMesa
                key={m.id}
                m={m}
                onQuitar={rol === 'admin' ? () => setAQuitar(m) : undefined}
              />
            ))}
          </ul>
          <p className="mt-3 text-nota text-tinta-2">
            Una mesa se ocupa sola al registrar la venta con su número en el punto de venta.
          </p>
        </>
      )}
      {rol === 'admin' && (
        <form onSubmit={agregar} className={`${TARJETA} mt-8 max-w-xl`}>
          <h2 className="text-titular">Agregar una mesa</h2>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <label className="min-w-0 flex-1 basis-40 text-nota">
              Nombre
              <input
                required
                value={nombre}
                maxLength={40}
                placeholder="Mesa 9"
                onChange={(e) => setNombre(e.target.value)}
                className={`mt-1.5 ${CAMPO}`}
              />
            </label>
            <label className="w-24 shrink-0 text-nota">
              Personas
              <input
                inputMode="numeric"
                value={capacidad}
                onChange={(e) => setCapacidad(e.target.value.replace(/\D/g, ''))}
                className={`mt-1.5 ${CAMPO}`}
              />
            </label>
            <button type="submit" disabled={guardando} className={BOTON_PRINCIPAL}>
              Agregar
            </button>
          </div>
        </form>
      )}
      {aQuitar && (
        <ModalConfirmar
          titulo={`¿Quitar ${aQuitar.nombre}?`}
          descripcion="Deja de aparecer en el plano. Puedes volver a agregarla cuando quieras."
          textoConfirmar="Quitar mesa"
          peligro
          onConfirmar={() => void quitar(aQuitar)}
          onCancelar={() => setAQuitar(null)}
        />
      )}
      <AvisoFlotante aviso={aviso} />
    </div>
  );
}

export default function MesasPage() {
  const { rol, cargando } = useRol();
  // Sin el rol resuelto, al mesero se le montaría un instante la vista de la caja.
  if (cargando) return null;
  return rol === 'mesero' ? <MesasSalon /> : <MesasCaja />;
}
