'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRol } from '@/lib/use-rol';
import { adminFetch } from '@/lib/admin-fetch';
import { formatPrecio } from '@/lib/formato';
import {
  diasDeLaSemana,
  etiquetaDia,
  fechaBogotaDesdeISO,
  formatearFechaCorta,
  hoyBogota,
  sumarDias,
} from '@/lib/semana';
import CargandoSkeleton from '@/components/CargandoSkeleton';
import ModalBase from '@/components/ModalBase';
import {
  BOTON_PRINCIPAL,
  BOTON_REDONDO,
  BOTON_SECUNDARIO,
  BOTON_TEXTO,
  LISTA,
  PAGINA,
  TARJETA,
  claseCampo,
} from '@/components/formulario/estilos';
import EncabezadoPagina from '@/components/panel/EncabezadoPagina';
import Icono from '@/components/tienda/Icono';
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

function nombreCompleto(emp: Empleado) {
  return [emp.nombre, emp.apellido].filter(Boolean).join(' ');
}

type AsistenciaDia = { fecha: string; trabajo: boolean; motivo: string | null };
type Adelanto = {
  id: string;
  empleado_id: string;
  nomina_semana_id: string;
  monto: number;
  fecha: string;
  motivo: string | null;
};

type SemanaNomina = {
  id: string;
  empleado_id: string;
  semana_inicio: string;
  semana_fin: string;
  monto_base: number;
  dias_esperados: number;
  dias_trabajados: number;
  total_adelantos: number;
  neto_pagar: number;
  saldo_pendiente: number;
  estado: 'en_curso' | 'liquidada';
  liquidada_en: string | null;
  notas: string | null;
  asistencia: AsistenciaDia[];
  adelantos: Adelanto[];
};

type TableroFila = { empleado: Empleado; semana: SemanaNomina };

function estadoDia(semana: SemanaNomina, fecha: string): 'trabajo' | 'falta' | 'sin_marcar' {
  const fila = semana.asistencia.find((a) => a.fecha === fecha);
  if (!fila) return 'sin_marcar';
  return fila.trabajo ? 'trabajo' : 'falta';
}

const TEXTO_DIA = { trabajo: 'trabajó', falta: 'no trabajó', sin_marcar: 'sin marcar' } as const;

function FilaTablero({ fila, onCambio }: { fila: TableroFila; onCambio: () => void }) {
  const { empleado, semana } = fila;
  const [formAdelanto, setFormAdelanto] = useState(false);
  const [monto, setMonto] = useState('');
  const [motivo, setMotivo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmandoLiquidar, setConfirmandoLiquidar] = useState(false);
  const [liquidando, setLiquidando] = useState(false);
  const [errorLiquidar, setErrorLiquidar] = useState<string | null>(null);

  const bloqueada = semana.estado === 'liquidada';
  const dias = diasDeLaSemana(semana.semana_inicio);

  // Ciclo: sin marcar → trabajó → no trabajó → sin marcar.
  async function alternarDia(fecha: string) {
    if (bloqueada) return;
    const estado = estadoDia(semana, fecha);
    const ruta = `/nomina/semanas/${semana.id}/asistencia/${fecha}`;
    if (estado === 'falta') {
      await adminFetch(ruta, { method: 'DELETE' });
    } else {
      await adminFetch(ruta, {
        method: 'PUT',
        body: JSON.stringify({ trabajo: estado === 'sin_marcar' }),
      });
    }
    onCambio();
  }

  async function agregarAdelanto(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setEnviando(true);
    try {
      const res = await adminFetch('/nomina/adelantos', {
        method: 'POST',
        body: JSON.stringify({
          empleado_id: empleado.id,
          monto: Number(monto),
          fecha: hoyBogota(),
          motivo: motivo || undefined,
        }),
      });
      if (!res.ok) {
        throw new Error(
          await leerErrorApi(res, 'No se pudo registrar el adelanto.'),
        );
      }
      setMonto('');
      setMotivo('');
      setFormAdelanto(false);
      onCambio();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar el adelanto.');
    } finally {
      setEnviando(false);
    }
  }

  async function eliminarAdelanto(id: string) {
    await adminFetch(`/nomina/adelantos/${id}`, { method: 'DELETE' });
    onCambio();
  }

  async function confirmarLiquidar() {
    setErrorLiquidar(null);
    setLiquidando(true);
    try {
      const res = await adminFetch(`/nomina/semanas/${semana.id}/liquidacion`, {
        method: 'PUT',
        body: JSON.stringify({}),
      });
      if (!res.ok) {
        throw new Error(
          await leerErrorApi(res, 'No se pudo liquidar la semana.'),
        );
      }
      setConfirmandoLiquidar(false);
      onCambio();
    } catch (err) {
      setErrorLiquidar(err instanceof Error ? err.message : 'No se pudo liquidar la semana.');
    } finally {
      setLiquidando(false);
    }
  }

  return (
    <section className={TARJETA}>
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="min-w-0">
          <h2 className="text-titular break-words">
            {nombreCompleto(empleado)}
            {empleado.telefono && (
              <a
                href={`tel:${empleado.telefono}`}
                className="-my-3 ml-2 inline-flex min-h-11 items-center align-middle text-nota text-acento-tinta"
              >
                {empleado.telefono}
              </a>
            )}
          </h2>
          <p className="text-nota text-tinta-2">
            {empleado.cargo && `${empleado.cargo} · `}
            {formatPrecio(empleado.monto_semanal)}/semana · {semana.dias_esperados} días esperados
          </p>
        </div>
        <div className="ml-auto text-right">
          <p className="text-titulo-hoja tabular-nums">
            {formatPrecio(semana.neto_pagar)}
          </p>
          <p className="text-nota text-tinta-2">
            {semana.dias_trabajados}/{semana.dias_esperados} días · adelantos {formatPrecio(semana.total_adelantos)}
          </p>
        </div>
      </div>

      {semana.saldo_pendiente > 0 && (
        <p className="mt-2 text-nota font-medium text-peligro">
          Los adelantos superan lo ganado por {formatPrecio(semana.saldo_pendiente)}.
        </p>
      )}

      <div className="mt-4 grid max-w-md grid-cols-7 gap-1 sm:gap-1.5">
        {dias.map((fecha, i) => {
          const estado = estadoDia(semana, fecha);
          return (
            <button
              key={fecha}
              type="button"
              disabled={bloqueada}
              onClick={() => alternarDia(fecha)}
              aria-label={`${formatearFechaCorta(fecha)}: ${TEXTO_DIA[estado]}`}
              className={`presionable flex h-12 min-w-0 flex-col items-center justify-center rounded-foto text-nota disabled:cursor-not-allowed ${
                estado === 'trabajo'
                  ? 'bg-exito text-superficie'
                  : estado === 'falta'
                    ? 'bg-peligro-suave text-peligro'
                    : 'bg-relleno text-tinta-2'
              }`}
            >
              <span>{etiquetaDia(i)}</span>
              <span className="text-nota">{Number(fecha.slice(8, 10))}</span>
            </button>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 empty:hidden">
        {semana.adelantos.map((a) => (
          <span
            key={a.id}
            className="flex max-w-full items-center gap-1.5 rounded-full bg-relleno px-3 py-1 text-nota break-words"
          >
            {formatPrecio(a.monto)}
            {a.motivo && ` · ${a.motivo}`}
            {!bloqueada && (
              <button
                type="button"
                onClick={() => eliminarAdelanto(a.id)}
                aria-label="Eliminar adelanto"
                className="-my-3 -mr-3 grid size-11 place-items-center text-tinta-2"
              >
                <Icono nombre="cerrar" tamano={16} />
              </button>
            )}
          </span>
        ))}
      </div>

      {formAdelanto && (
        <ModalBase
          titulo="Registrar adelanto"
          subtitulo={nombreCompleto(empleado)}
          ancho="sm"
          cerrarConFondo={false}
          bloqueado={enviando}
          onCerrar={() => setFormAdelanto(false)}
          pie={
            <div className="flex flex-wrap items-center justify-end gap-2">
              {error && <p className="mr-auto text-apoyo text-peligro">{error}</p>}
              <button
                type="button"
                onClick={() => setFormAdelanto(false)}
                disabled={enviando}
                className={BOTON_SECUNDARIO}
              >
                Cancelar
              </button>
              <button
                type="submit"
                form={`form-adelanto-${empleado.id}`}
                disabled={enviando}
                className={BOTON_PRINCIPAL}
              >
                {enviando ? 'Registrando…' : 'Registrar'}
              </button>
            </div>
          }
        >
          <form id={`form-adelanto-${empleado.id}`} onSubmit={agregarAdelanto} className="space-y-3">
            <div>
              <label className="block text-nota">
              Monto
              <input
                required
                type="number"
                min="1"
                inputMode="numeric"
                value={monto}
                onChange={(e) => setMonto(e.target.value)}
                className={claseCampo(false)}
              />
              </label>
            </div>
            <div>
              <label className="block text-nota">
              Motivo (opcional)
              <input
                value={motivo}
                onChange={(e) => setMotivo(e.target.value)}
                className={claseCampo(false)}
              />
              </label>
            </div>
          </form>
        </ModalBase>
      )}

      {confirmandoLiquidar && (
        <ModalBase
          titulo="¿Liquidar la semana?"
          ancho="sm"
          bloqueado={liquidando}
          enfocarPrimerCampo={false}
          onCerrar={() => setConfirmandoLiquidar(false)}
          pie={
            <div className="flex flex-wrap items-center justify-end gap-2">
              {errorLiquidar && (
                <p className="mr-auto text-apoyo text-peligro">{errorLiquidar}</p>
              )}
              <button
                type="button"
                onClick={() => setConfirmandoLiquidar(false)}
                disabled={liquidando}
                className={BOTON_SECUNDARIO}
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmarLiquidar}
                disabled={liquidando}
                className={BOTON_PRINCIPAL}
              >
                {liquidando ? 'Liquidando…' : 'Confirmar liquidación'}
              </button>
            </div>
          }
        >
          <p className="text-apoyo text-tinta-2">
            Vas a liquidar la semana de <strong>{nombreCompleto(empleado)}</strong> por{' '}
            <strong>{formatPrecio(semana.neto_pagar)}</strong>. Después de liquidar no se puede editar la
            asistencia ni los adelantos de esta semana.
          </p>
        </ModalBase>
      )}

      <div className="mt-3 border-t border-linea pt-3">
        {bloqueada ? (
          <p className="text-nota font-medium text-tinta-2">
            Liquidada {semana.liquidada_en && `el ${formatearFechaCorta(fechaBogotaDesdeISO(semana.liquidada_en))}`}
          </p>
        ) : (
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                setError(null);
                setFormAdelanto(true);
              }}
              className={`${BOTON_TEXTO} -ml-3`}
            >
              Registrar adelanto
            </button>
            <button
              type="button"
              onClick={() => setConfirmandoLiquidar(true)}
              className={BOTON_SECUNDARIO}
            >
              Liquidar semana
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

function TableroAdmin() {
  const [semanaAncla, setSemanaAncla] = useState(hoyBogota);
  const [filas, setFilas] = useState<TableroFila[]>([]);
  const [cargando, setCargando] = useState(true);

  // `silencioso`: refresca los datos en su sitio, sin volver al esqueleto de carga.
  async function cargar(silencioso = false) {
    if (!silencioso) setCargando(true);
    const res = await adminFetch(`/nomina/tablero?semana_inicio=${semanaAncla}`);
    if (res.ok) setFilas(await res.json());
    setCargando(false);
  }

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [semanaAncla]);

  const rango =
    filas.length > 0
      ? `${formatearFechaCorta(filas[0].semana.semana_inicio)} – ${formatearFechaCorta(filas[0].semana.semana_fin)}`
      : '';
  const totalSemana = filas.reduce(
    (suma, f) => suma + (f.semana.estado === 'liquidada' ? 0 : f.semana.neto_pagar),
    0,
  );

  return (
    <div className={PAGINA}>
      <EncabezadoPagina
        titulo="Nómina"
        detalle={filas.length > 0 ? `${formatPrecio(totalSemana)} por pagar esta semana` : undefined}
        accion={
          <Link href="/admin/nomina/empleados" className={BOTON_SECUNDARIO}>
            Trabajadores
          </Link>
        }
      />
      <div className="mt-5 flex max-w-sm items-center justify-between rounded-control bg-superficie">
        <button
          type="button"
          onClick={() => setSemanaAncla((s) => sumarDias(s, -7))}
          aria-label="Semana anterior"
          className={BOTON_REDONDO}
        >
          <Icono nombre="atras" tamano={20} />
        </button>
        <span aria-live="polite" className="text-apoyo font-semibold">
          {rango}
        </span>
        <button
          type="button"
          onClick={() => setSemanaAncla((s) => sumarDias(s, 7))}
          aria-label="Semana siguiente"
          className={BOTON_REDONDO}
        >
          <Icono nombre="flecha" tamano={20} />
        </button>
      </div>
      <p className="mt-3 text-nota text-tinta-2">
        Toca un día: una vez si trabajó, dos si faltó, tres para borrarlo.
      </p>

      <div className="mt-4 space-y-3">
        {cargando ? (
          <CargandoSkeleton filas={3} />
        ) : filas.length === 0 ? (
          <p className="text-apoyo text-tinta-2">
            No hay trabajadores activos.{' '}
            <Link href="/admin/nomina/empleados" className="text-acento-tinta hover:underline">
              Registrar uno
            </Link>
            .
          </p>
        ) : (
          filas.map((fila) => <FilaTablero key={fila.empleado.id} fila={fila} onCambio={() => cargar(true)} />)
        )}
      </div>
    </div>
  );
}

function MiNomina() {
  const [semanaActual, setSemanaActual] = useState<SemanaNomina | null | undefined>(undefined);
  const [historico, setHistorico] = useState<SemanaNomina[]>([]);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    async function cargar() {
      const [resActual, resHistorico] = await Promise.all([
        adminFetch('/nomina/yo/semana-actual'),
        adminFetch('/nomina/yo/historico'),
      ]);
      if (resActual.ok) {
        const body = await resActual.json();
        setSemanaActual(body.semana);
      }
      if (resHistorico.ok) setHistorico(await resHistorico.json());
      setCargando(false);
    }
    cargar();
  }, []);

  if (cargando) {
    return (
      <div className={PAGINA}>
        <CargandoSkeleton filas={3} />
      </div>
    );
  }

  if (semanaActual === null) {
    return (
      <div className={PAGINA}>
        <EncabezadoPagina titulo="Mi nómina" />
        <p className="mt-4 text-apoyo text-tinta-2">
          Todavía no tienes una nómina registrada. Habla con administración.
        </p>
      </div>
    );
  }

  return (
    <div className={PAGINA}>
      <EncabezadoPagina titulo="Mi nómina" />

      {semanaActual && (
        <div className="mt-5 rounded-tarjeta bg-superficie p-5">
          <p className="text-apoyo text-tinta-2">
            Semana actual · {formatearFechaCorta(semanaActual.semana_inicio)} –{' '}
            {formatearFechaCorta(semanaActual.semana_fin)}
          </p>
          <p className="mt-1 text-titulo-grande tabular-nums">
            {formatPrecio(semanaActual.neto_pagar)}
          </p>
          <p className="mt-1 text-apoyo text-tinta-2">
            {semanaActual.estado === 'en_curso'
              ? 'Estimado: se confirma el domingo.'
              : 'Liquidada'}{' '}
            · {semanaActual.dias_trabajados}/{semanaActual.dias_esperados} días · adelantos{' '}
            {formatPrecio(semanaActual.total_adelantos)}
          </p>
        </div>
      )}

      <h2 className="mt-8 text-titular text-tinta">Historial</h2>
      {historico.length === 0 ? (
        <p className="mt-2 text-apoyo text-tinta-2">Todavía no hay semanas liquidadas.</p>
      ) : (
        <ul className={`${LISTA} mt-2`}>
          {historico
            .filter((s) => s.estado === 'liquidada')
            .map((s) => (
              <li
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-3"
              >
                <span className="text-apoyo text-tinta-2">
                  {formatearFechaCorta(s.semana_inicio)} – {formatearFechaCorta(s.semana_fin)}
                </span>
                <span className="font-medium text-tinta">{formatPrecio(s.neto_pagar)}</span>
              </li>
            ))}
        </ul>
      )}
    </div>
  );
}

export default function NominaPage() {
  const { rol, cargando } = useRol();
  // Esperar a que se resuelva el rol antes de elegir qué montar — decidir
  // con rol todavía en null (valor inicial de useRol) montaba MiNomina
  // primero y después lo reemplazaba por TableroAdmin apenas resolvía,
  // duplicando el fetch y el parpadeo de carga para cualquier admin.
  if (cargando) {
    return (
      <div className={PAGINA}>
        <CargandoSkeleton filas={3} />
      </div>
    );
  }
  return rol === 'admin' ? <TableroAdmin /> : <MiNomina />;
}
