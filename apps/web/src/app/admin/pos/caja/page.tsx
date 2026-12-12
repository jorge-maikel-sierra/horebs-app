'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';
import { formatPrecio } from '@/lib/formato';
import type { TurnoDto } from '@/lib/pos/turno';
import ModalBase from '@/components/ModalBase';
import type { PedidoAdmin } from '@/components/pedidos/tipos';

type Resumen = {
  total_efectivo: number;
  total_transferencia: number;
  total_tarjeta: number;
  total_ventas: number;
  cantidad_ventas: number;
  pago_domiciliarios?: number;
};
type CierreHistorial = {
  id: string;
  cerrado_en: string;
  monto_final_contado: number | null;
  monto_esperado_efectivo: number;
  diferencia_caja: number | null;
};
type PagoTurno = { id: string; metodo: string; total: number; hora: string };
type Actual = { turno: TurnoDto | null; resumen: Resumen | null; monto_esperado_efectivo?: number | null; dias_abierto?: number };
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

const hora = (iso: string) =>
  new Intl.DateTimeFormat('es-CO', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Bogota' }).format(new Date(iso));

function Tarjeta({ titulo, valor, nota }: { titulo: string; valor: string; nota?: string }) {
  return (
    <div className="min-w-0 rounded-2xl border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] p-4">
      <p className="text-sm text-[color:var(--pos-secundario)]">{titulo}</p>
      <p className="mt-2 truncate text-2xl font-extrabold tabular-nums">{valor}</p>
      <p className="mt-1 min-h-4 text-xs text-[color:var(--pos-secundario)]">{nota}</p>
    </div>
  );
}

function Tabla({ titulo, columnas, filas }: { titulo: string; columnas: string[]; filas: string[][] }) {
  return (
    <section className="rounded-2xl border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] p-4">
      <h3 className="text-lg font-bold">{titulo}</h3>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[28rem] text-left text-sm">
          <thead>
            <tr className="border-b border-[color:var(--pos-borde)] text-[color:var(--pos-secundario)]">
              {columnas.map((c) => (
                <th key={c} className="py-2 pr-3 font-semibold">{c}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filas.length === 0 ? (
              <tr><td colSpan={columnas.length} className="py-3 text-[color:var(--pos-secundario)]">No hay registros.</td></tr>
            ) : (
              filas.map((f, i) => (
                <tr key={i} className="border-b border-[color:var(--pos-borde)] last:border-0">
                  {f.map((c, j) => (
                    <td key={j} className="py-2 pr-3 tabular-nums">{c}</td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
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
  const [cierres, setCierres] = useState<CierreHistorial[]>([]);
  const [pagos, setPagos] = useState<PagoTurno[]>([]);
  const [cerrando, setCerrando] = useState(false);

  const cargar = useCallback(() => {
    adminFetch('/turnos/actual')
      .then(async (res) => {
        if (res.ok) setActual((await res.json()) as Actual);
        else setError(await leerErrorApi(res, 'No se pudo leer la caja.'));
      })
      .catch(() => setError('No se pudo leer la caja.'));
  }, []);
  useEffect(cargar, [cargar]);

  useEffect(() => {
    adminFetch('/turnos/cierres')
      .then(async (res) => { if (res.ok) setCierres((await res.json()) as CierreHistorial[]); })
      .catch(() => undefined);
  }, [cierre]);

  const desde = actual?.turno?.abierto_en;
  useEffect(() => {
    if (!desde) return;
    adminFetch('/admin/pedidos')
      .then(async (res) => {
        if (!res.ok) return;
        const todos = (await res.json()) as PedidoAdmin[];
        setPagos(
          todos
            .filter((p) => p.created_at >= desde && p.estado !== 'pendiente' && p.estado !== 'cancelado' && !(p.canal === 'pos' && p.pago_estado === 'pendiente'))
            .map((p) => ({ id: p.id.slice(0, 8), metodo: p.metodo_pago, total: p.total, hora: p.created_at })),
        );
      })
      .catch(() => undefined);
  }, [desde, actual]);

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
    setCerrando(false);
    cargar();
  }

  const turno = actual?.turno ?? null;
  return (
    <div className="mx-auto w-full min-w-0 max-w-6xl space-y-5 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-bold">Caja y arqueo</h2>
          <p className="text-sm text-[color:var(--pos-secundario)]">Control de efectivo y pagos del turno</p>
        </div>
        {turno && (
          <button type="button" onClick={() => { setError(null); setCerrando(true); }} className={BOTON}>Cerrar caja</button>
        )}
      </div>
      {error && !cerrando && <p role="alert" className="rounded-lg bg-[color:var(--pos-error-suave)] p-3 text-sm text-[color:var(--pos-error)]">{error}</p>}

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
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Tarjeta titulo="Base inicial" valor={formatPrecio(turno.monto_inicial)} nota={`Apertura ${hora(turno.abierto_en)}`} />
            <Tarjeta titulo="Pagos registrados" valor={formatPrecio(actual.resumen?.total_ventas ?? 0)} nota={`${actual.resumen?.cantidad_ventas ?? 0} ventas`} />
            <Tarjeta titulo="Efectivo esperado" valor={formatPrecio(actual.monto_esperado_efectivo ?? turno.monto_inicial)} nota="Incluye movimientos" />
            <Tarjeta titulo="Movimientos de caja" valor={formatPrecio(-(actual.resumen?.pago_domiciliarios ?? 0))} nota="Pago a domiciliarios" />
          </div>
          {actual.resumen && (
            <section className="rounded-2xl border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] p-4">
              <h3 className="mb-1 text-lg font-bold">Ventas por método</h3>
              <ResumenVentas r={actual.resumen} />
            </section>
          )}
          <Tabla
            titulo="Movimientos"
            columnas={['Concepto', 'Tipo', 'Valor', 'Hora']}
            filas={(actual.resumen?.pago_domiciliarios ?? 0) > 0 ? [['Pago a domiciliarios', 'Egreso', formatPrecio(-(actual.resumen?.pago_domiciliarios ?? 0)), 'Automático']] : []}
          />
          <Tabla
            titulo="Pagos del turno"
            columnas={['Pedido', 'Método', 'Valor', 'Hora']}
            filas={pagos.map((p) => [`#${p.id}`, p.metodo, formatPrecio(p.total), hora(p.hora)])}
          />
          <Tabla
            titulo="Cierres de caja"
            columnas={['Fecha', 'Contado', 'Esperado', 'Diferencia']}
            filas={cierres.map((c) => [hora(c.cerrado_en), c.monto_final_contado === null ? '—' : formatPrecio(c.monto_final_contado), formatPrecio(c.monto_esperado_efectivo), c.diferencia_caja === null ? '—' : formatPrecio(c.diferencia_caja)])}
          />
          {cerrando && (
            <ModalBase
              titulo="Cerrar caja"
              subtitulo={`Efectivo esperado: ${formatPrecio(actual.monto_esperado_efectivo ?? turno.monto_inicial)}`}
              ancho="sm"
              cerrarConFondo={false}
              bloqueado={ocupado}
              onCerrar={() => setCerrando(false)}
              pie={
                <div className="flex justify-end gap-2">
                  <button type="button" disabled={ocupado} onClick={() => setCerrando(false)} className="min-h-12 rounded-xl border border-[color:var(--pos-borde)] px-5 font-semibold">Cancelar</button>
                  <button type="submit" form="form-cerrar-caja" disabled={ocupado} className={BOTON}>{ocupado ? 'Cerrando…' : 'Confirmar cierre'}</button>
                </div>
              }
            >
              <form id="form-cerrar-caja" onSubmit={cerrar} className="space-y-3">
                <label className="block text-sm font-semibold">Efectivo contado (opcional)
                  <input className={`${CAMPO} mt-1`} inputMode="numeric" value={contado} onChange={(e) => setContado(e.target.value.replace(/\D/g, ''))} />
                </label>
                <label className="block text-sm font-semibold">Notas del cierre
                  <textarea className={`${CAMPO} mt-1 py-2`} rows={2} maxLength={500} value={notas} onChange={(e) => setNotas(e.target.value)} />
                </label>
                {error && <p role="alert" className="rounded-lg bg-[color:var(--pos-error-suave)] p-3 text-sm text-[color:var(--pos-error)]">{error}</p>}
              </form>
            </ModalBase>
          )}
        </>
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
    <Contenido />
  );
}
