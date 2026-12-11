'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import PaginaEstacion from '@/components/pos/estacion/PaginaEstacion';
import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';
import { formatPrecio } from '@/lib/formato';
import type { TurnoDto } from '@/lib/pos/turno';

type Resumen = {
  total_efectivo: number;
  total_transferencia: number;
  total_tarjeta: number;
  total_ventas: number;
  cantidad_ventas: number;
};
type Actual = { turno: TurnoDto | null; resumen: Resumen | null; dias_abierto?: number };
type Cierre = { resumen: Resumen; monto_esperado_efectivo: number; diferencia_caja: number | null };

const CAMPO = 'min-h-12 w-full rounded-lg border border-[color:var(--pos-borde)] bg-[color:var(--pos-fondo)] px-3 text-base';
const BOTON = 'min-h-12 rounded-xl bg-[color:var(--pos-primario)] px-6 font-bold text-white disabled:bg-[color:var(--pos-desactivado)]';

function Fila({ etiqueta, valor }: { etiqueta: string; valor: number }) {
  return (
    <div className="flex justify-between border-b border-[color:var(--pos-borde)] py-2 text-sm">
      <dt className="text-[color:var(--pos-secundario)]">{etiqueta}</dt>
      <dd className="font-semibold tabular-nums">{formatPrecio(valor)}</dd>
    </div>
  );
}

function ResumenVentas({ r }: { r: Resumen }) {
  return (
    <dl>
      <Fila etiqueta={`Ventas (${r.cantidad_ventas})`} valor={r.total_ventas} />
      <Fila etiqueta="Efectivo" valor={r.total_efectivo} />
      <Fila etiqueta="Transferencia" valor={r.total_transferencia} />
      <Fila etiqueta="Tarjeta" valor={r.total_tarjeta} />
    </dl>
  );
}

function Contenido() {
  const [actual, setActual] = useState<Actual | null>(null);
  const [cierre, setCierre] = useState<Cierre | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [base, setBase] = useState('');
  const [contado, setContado] = useState('');
  const [notas, setNotas] = useState('');
  const [ocupado, setOcupado] = useState(false);

  const cargar = useCallback(() => {
    adminFetch('/turnos/actual')
      .then(async (res) => {
        if (res.ok) setActual((await res.json()) as Actual);
        else setError(await leerErrorApi(res, 'No se pudo leer la caja.'));
      })
      .catch(() => setError('No se pudo leer la caja.'));
  }, []);
  useEffect(cargar, [cargar]);

  async function abrir(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const monto = Number(base);
    if (base === '' || !Number.isFinite(monto) || monto < 0) return setError('Ingresa la base inicial (puede ser 0).');
    setOcupado(true);
    const res = await adminFetch('/turnos', { method: 'POST', body: JSON.stringify({ monto_inicial: monto }) });
    setOcupado(false);
    if (!res.ok) return setError(await leerErrorApi(res, 'No se pudo abrir la caja.'));
    setCierre(null);
    setBase('');
    cargar();
  }

  async function cerrar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const monto = contado === '' ? undefined : Number(contado);
    if (monto !== undefined && (!Number.isFinite(monto) || monto < 0)) return setError('El monto contado no es válido.');
    setOcupado(true);
    const res = await adminFetch('/turnos/actual', {
      method: 'PATCH',
      body: JSON.stringify({ estado: 'cerrado', monto_final_contado: monto, notas_cierre: notas.trim() || undefined }),
    });
    setOcupado(false);
    if (!res.ok) return setError(await leerErrorApi(res, 'No se pudo cerrar la caja.'));
    setCierre((await res.json()) as Cierre);
    setContado('');
    setNotas('');
    cargar();
  }

  const turno = actual?.turno ?? null;
  return (
    <div className="mx-auto max-w-2xl space-y-5 p-4 sm:p-6">
      <h2 className="text-2xl font-bold">Caja y cierre</h2>
      {error && <p role="alert" className="rounded-lg bg-[color:var(--pos-error-suave)] p-3 text-sm text-[color:var(--pos-error)]">{error}</p>}

      {cierre && (
        <section className="rounded-xl border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] p-4">
          <h3 className="mb-2 font-bold">Caja cerrada</h3>
          <ResumenVentas r={cierre.resumen} />
          <p className="mt-3 text-sm">Efectivo esperado en caja: <b>{formatPrecio(cierre.monto_esperado_efectivo)}</b></p>
          {cierre.diferencia_caja !== null && (
            <p className="text-sm">Diferencia contra lo contado: <b>{formatPrecio(cierre.diferencia_caja)}</b></p>
          )}
        </section>
      )}

      {!actual ? (
        <p className="text-sm text-[color:var(--pos-secundario)]">Cargando…</p>
      ) : turno ? (
        <section className="space-y-4 rounded-xl border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] p-4">
          <p className="text-sm text-[color:var(--pos-secundario)]">
            Abierta desde {new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Bogota' }).format(new Date(turno.abierto_en))} · base {formatPrecio(turno.monto_inicial)}
          </p>
          {actual.resumen && <ResumenVentas r={actual.resumen} />}
          <form onSubmit={cerrar} className="space-y-3 border-t border-[color:var(--pos-borde)] pt-4">
            <label className="block text-sm font-semibold">Efectivo contado (opcional)
              <input className={`${CAMPO} mt-1`} inputMode="numeric" value={contado} onChange={(e) => setContado(e.target.value.replace(/\D/g, ''))} />
            </label>
            <label className="block text-sm font-semibold">Notas del cierre
              <textarea className={`${CAMPO} mt-1 py-2`} rows={2} maxLength={500} value={notas} onChange={(e) => setNotas(e.target.value)} />
            </label>
            <button type="submit" disabled={ocupado} className={BOTON}>{ocupado ? 'Cerrando…' : 'Cerrar caja'}</button>
          </form>
        </section>
      ) : (
        <form onSubmit={abrir} className="space-y-3 rounded-xl border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] p-4">
          <p className="text-sm text-[color:var(--pos-secundario)]">La caja está cerrada. Ábrela con la base en efectivo para vender.</p>
          <label className="block text-sm font-semibold">Base inicial
            <input className={`${CAMPO} mt-1`} inputMode="numeric" value={base} onChange={(e) => setBase(e.target.value.replace(/\D/g, ''))} />
          </label>
          <button type="submit" disabled={ocupado} className={BOTON}>{ocupado ? 'Abriendo…' : 'Abrir caja'}</button>
        </form>
      )}
    </div>
  );
}

export default function Pagina() {
  return (
    <PaginaEstacion titulo="Caja y cierre">
      <Contenido />
    </PaginaEstacion>
  );
}
