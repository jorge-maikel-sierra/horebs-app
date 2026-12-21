'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';
import { formatPrecio } from '@/lib/formato';
import type { TurnoDto } from '@/lib/pos/turno';
import CargandoSkeleton from '@/components/CargandoSkeleton';
import {
  BOTON_PRINCIPAL,
  BOTON_SECUNDARIO,
  CAMPO,
  LISTA,
  PAGINA,
  TARJETA,
} from '@/components/formulario/estilos';
import EncabezadoPagina from '@/components/panel/EncabezadoPagina';
import ModalBase from '@/components/ModalBase';
import type { PedidoAdmin } from '@/components/pedidos/tipos';

type Resumen = {
  total_efectivo: number;
  total_transferencia: number;
  total_tarjeta: number;
  total_ventas: number;
  cantidad_ventas: number;
  pago_domiciliarios?: number;
  pago_domiciliarios_efectivo?: number;
  pago_domiciliarios_transferencia?: number;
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

const hora = (iso: string) =>
  new Intl.DateTimeFormat('es-CO', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Bogota' }).format(new Date(iso));

const METODO: Record<string, string> = {
  efectivo: 'Efectivo',
  transferencia: 'Transferencia',
  tarjeta: 'Tarjeta',
};

/** Una cifra grande y las partes que la explican. */
function Cuenta({
  titulo,
  valor,
  nota,
  partes,
}: {
  titulo: string;
  valor: number;
  nota?: string;
  partes: [string, number][];
}) {
  return (
    <section className={TARJETA}>
      <h2 className="text-apoyo text-tinta-2">{titulo}</h2>
      <p className="text-titulo-grande tabular-nums">{formatPrecio(valor)}</p>
      {nota && <p className="text-nota text-tinta-2">{nota}</p>}
      <dl className="mt-4 space-y-2 border-t border-linea pt-4">
        {partes.map(([etiqueta, v]) => (
          <div key={etiqueta} className="flex justify-between gap-3 text-apoyo">
            <dt className="text-tinta-2">{etiqueta}</dt>
            <dd className="font-semibold tabular-nums">{formatPrecio(v)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

const partesVentas = (r: Resumen): [string, number][] => [
  ['Efectivo', r.total_efectivo],
  ['Transferencia', r.total_transferencia],
  ['Tarjeta', r.total_tarjeta],
];

type FilaLista = { clave: string; texto: string; nota: string; valor: string; tono?: string };

function Lista({ titulo, vacio, filas }: { titulo: string; vacio: string; filas: FilaLista[] }) {
  return (
    <section className="min-w-0">
      <h2 className="mb-2 text-titular">{titulo}</h2>
      {filas.length === 0 ? (
        <p className={`${TARJETA} text-apoyo text-tinta-2`}>{vacio}</p>
      ) : (
        <ul className={LISTA}>
          {filas.map((f) => (
            <li key={f.clave} className="flex min-h-14 items-center justify-between gap-3 px-4 py-2.5">
              <span className="min-w-0">
                <span className="block text-apoyo">{f.texto}</span>
                <span className="block text-nota text-tinta-2 tabular-nums">{f.nota}</span>
              </span>
              <span className={`shrink-0 text-titular tabular-nums ${f.tono ?? ''}`}>{f.valor}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function diferencia(d: number | null): { valor: string; tono?: string } {
  if (d === null) return { valor: 'Sin contar' };
  if (d === 0) return { valor: 'Cuadró', tono: 'text-exito' };
  return d < 0
    ? { valor: `Faltó ${formatPrecio(-d)}`, tono: 'text-peligro' }
    : { valor: `Sobró ${formatPrecio(d)}`, tono: 'text-aviso' };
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
  const historial = (
    <Lista
      titulo="Cierres anteriores"
      vacio="Todavía no hay cierres."
      filas={cierres.map((c) => ({
        clave: c.id,
        texto: hora(c.cerrado_en),
        nota:
          c.monto_final_contado === null
            ? `Esperado ${formatPrecio(c.monto_esperado_efectivo)}`
            : `Contado ${formatPrecio(c.monto_final_contado)} de ${formatPrecio(c.monto_esperado_efectivo)}`,
        ...diferencia(c.diferencia_caja),
      }))}
    />
  );
  return (
    <div className={PAGINA}>
      <EncabezadoPagina
        titulo="Caja y cierre"
        detalle={
          turno
            ? `Abierta desde ${hora(turno.abierto_en)}`
            : actual
              ? 'La caja está cerrada'
              : undefined
        }
        accion={
          turno ? (
            <button type="button" onClick={() => { setError(null); setCerrando(true); }} className={BOTON_PRINCIPAL}>
              Cerrar caja
            </button>
          ) : undefined
        }
      />
      {error && !cerrando && (
        <p role="alert" className="mt-4 rounded-control bg-peligro-suave p-3 text-apoyo text-peligro">{error}</p>
      )}

      <div className="mt-5 space-y-8">
      {cierre && (
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <Cuenta
            titulo="Vendido en el turno que cerraste"
            valor={cierre.resumen.total_ventas}
            nota={`${cierre.resumen.cantidad_ventas} ventas`}
            partes={partesVentas(cierre.resumen)}
          />
          <section className={TARJETA}>
            <h2 className="text-apoyo text-tinta-2">Arqueo</h2>
            <p className={`text-titulo-grande ${diferencia(cierre.diferencia_caja).tono ?? ''}`}>
              {diferencia(cierre.diferencia_caja).valor}
            </p>
            <p className="text-nota text-tinta-2">
              Debía haber {formatPrecio(cierre.monto_esperado_efectivo)} en efectivo
            </p>
          </section>
        </div>
      )}

      {!actual ? (
        error ? null : <CargandoSkeleton filas={3} />
      ) : turno ? (
        <>
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <Cuenta
              titulo="Efectivo que debe haber"
              valor={actual.monto_esperado_efectivo ?? turno.monto_inicial}
              partes={[
                ['Base inicial', turno.monto_inicial],
                ['Ventas en efectivo', actual.resumen?.total_efectivo ?? 0],
                ['Pago a domiciliarios (pedidos por transferencia)', -(actual.resumen?.pago_domiciliarios_transferencia ?? 0)],
                ['Pago a domiciliarios (pedidos en efectivo)', -(actual.resumen?.pago_domiciliarios_efectivo ?? 0)],
              ]}
            />
            {actual.resumen && (
              <Cuenta
                titulo="Vendido en el turno"
                valor={actual.resumen.total_ventas}
                nota={`${actual.resumen.cantidad_ventas} ventas`}
                partes={partesVentas(actual.resumen)}
              />
            )}
          </div>
          <div className="grid items-start gap-x-4 gap-y-8 lg:grid-cols-2">
            <Lista
              titulo="Pagos del turno"
              vacio="Todavía no hay pagos en este turno."
              filas={pagos.map((p) => ({
                clave: p.id,
                texto: METODO[p.metodo] ?? p.metodo,
                nota: `${hora(p.hora)} · #${p.id}`,
                valor: formatPrecio(p.total),
              }))}
            />
            {historial}
          </div>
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
                  <button type="button" disabled={ocupado} onClick={() => setCerrando(false)} className={BOTON_SECUNDARIO}>Cancelar</button>
                  <button type="submit" form="form-cerrar-caja" disabled={ocupado} className={BOTON_PRINCIPAL}>{ocupado ? 'Cerrando…' : 'Confirmar cierre'}</button>
                </div>
              }
            >
              <form id="form-cerrar-caja" onSubmit={cerrar} className="space-y-3">
                <label className="block text-nota">Efectivo contado (opcional)
                  <input className={`mt-1.5 ${CAMPO}`} inputMode="numeric" value={contado} onChange={(e) => setContado(e.target.value.replace(/\D/g, ''))} />
                </label>
                <label className="block text-nota">Notas del cierre
                  <textarea className={`mt-1.5 ${CAMPO} py-2`} rows={2} maxLength={500} value={notas} onChange={(e) => setNotas(e.target.value)} />
                </label>
                {error && <p role="alert" className="rounded-control bg-peligro-suave p-3 text-apoyo text-peligro">{error}</p>}
              </form>
            </ModalBase>
          )}
        </>
      ) : (
        <>
        <form onSubmit={abrir} className={`${TARJETA} max-w-md space-y-4`}>
          <p className="text-apoyo">Cuenta el efectivo que hay al empezar y abre la caja para vender.</p>
          <label className="block text-nota">Base inicial
            <input className={`mt-1.5 ${CAMPO}`} inputMode="numeric" value={base} onChange={(e) => setBase(e.target.value.replace(/\D/g, ''))} />
          </label>
          <button type="submit" disabled={ocupado} className={BOTON_PRINCIPAL}>{ocupado ? 'Abriendo…' : 'Abrir caja'}</button>
        </form>
        {historial}
        </>
      )}
      </div>
    </div>
  );
}

export default function Pagina() {
  return (
    <Contenido />
  );
}
