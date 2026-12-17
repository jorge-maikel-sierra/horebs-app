'use client';

import { useEffect, useMemo, useState } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import { formatCantidad, type UnidadMedida } from '@/lib/formato';
import CargandoSkeleton from '@/components/CargandoSkeleton';
import EstadoVacio from '@/components/EstadoVacio';
import EncabezadoInventario from '@/components/inventario/EncabezadoInventario';
import { CAMPO, LISTA, PAGINA } from '@/components/inventario/estilos';

type TipoMovimiento = 'compra' | 'venta' | 'ajuste' | 'reversion' | 'merma';

type Movimiento = {
  id: string;
  insumo_id: string;
  insumo_nombre: string;
  unidad_medida: UnidadMedida;
  tipo: TipoMovimiento;
  cantidad_g: number;
  referencia_tipo: string | null;
  motivo: string | null;
  created_at: string;
};

const TIPO_LABEL: Record<TipoMovimiento, string> = {
  compra: 'Compra',
  venta: 'Venta',
  ajuste: 'Ajuste',
  reversion: 'Reversión',
  merma: 'Merma',
};

const TIPO_COLOR: Record<TipoMovimiento, string> = {
  compra: 'bg-[color:var(--success-100)] text-[color:var(--success-800)] dark:bg-[color:var(--success-900)] dark:text-[color:var(--success-200)]',
  venta: 'bg-[color:var(--pos-skeleton)] text-[color:var(--pos-secundario)]',
  ajuste: 'bg-[color:var(--pos-suave)] text-[color:var(--accent-ink)]',
  reversion: 'bg-[color:var(--pos-aviso-suave)] text-[color:var(--pos-aviso)]',
  merma: 'bg-[color:var(--pos-error-suave)] text-[color:var(--pos-error)]',
};

const ZONA = 'America/Bogota';
const MS_POR_DIA = 24 * 60 * 60 * 1000;

function diaBogota(iso: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(new Date(iso));
}

function tituloDia(dia: string, hoy: string, ayer: string): string {
  if (dia === hoy) return 'Hoy';
  if (dia === ayer) return 'Ayer';
  return new Intl.DateTimeFormat('es-CO', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${dia}T12:00:00Z`));
}

function hora(iso: string): string {
  return new Intl.DateTimeFormat('es-CO', { hour: 'numeric', minute: '2-digit', timeZone: ZONA }).format(
    new Date(iso),
  );
}

function motivoTexto(m: Movimiento): string {
  if (m.motivo) return m.motivo;
  if (m.referencia_tipo === 'pedido') return 'Por un pedido';
  return '';
}

export default function InventarioMovimientosPage() {
  const [movimientos, setMovimientos] = useState<Movimiento[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filtroTipo, setFiltroTipo] = useState('');
  const [busqueda, setBusqueda] = useState('');
  // Se fija al montar: la página no cruza la medianoche abierta sin recargarse.
  const [{ hoy, ayer }] = useState(() => {
    const ahora = Date.now();
    return {
      hoy: diaBogota(new Date(ahora).toISOString()),
      ayer: diaBogota(new Date(ahora - MS_POR_DIA).toISOString()),
    };
  });

  useEffect(() => {
    const query = filtroTipo ? `?tipo=${filtroTipo}` : '';
    adminFetch(`/inventario/movimientos${query}`)
      .then(async (res) => {
        if (!res.ok) throw new Error('No se pudo cargar el historial.');
        setMovimientos(await res.json());
        setError(null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Error desconocido.'))
      .finally(() => setCargando(false));
  }, [filtroTipo]);

  const dias = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    const visibles = q
      ? movimientos.filter((m) => m.insumo_nombre.toLowerCase().includes(q))
      : movimientos;
    const porDia = new Map<string, Movimiento[]>();
    for (const m of visibles) {
      const dia = diaBogota(m.created_at);
      porDia.set(dia, [...(porDia.get(dia) ?? []), m]);
    }
    return [...porDia.entries()];
  }, [movimientos, busqueda]);


  function cambiarTipo(tipo: string) {
    setCargando(true);
    setFiltroTipo(tipo);
  }

  return (
    <div className={PAGINA}>
      <EncabezadoInventario descripcion="Cada entrada y salida de stock, de la más reciente a la más antigua." />

      <div className="mt-4 flex items-center gap-2">
        <select
          value={filtroTipo}
          onChange={(e) => cambiarTipo(e.target.value)}
          aria-label="Tipo de movimiento"
          className={`${CAMPO} w-36! shrink-0`}
        >
          <option value="">Todos los tipos</option>
          {Object.entries(TIPO_LABEL).map(([valor, label]) => (
            <option key={valor} value={valor}>
              {label}
            </option>
          ))}
        </select>
        <input
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar insumo"
          aria-label="Buscar insumo"
          className={`${CAMPO} flex-1 sm:max-w-xs`}
        />
      </div>

      {cargando && <CargandoSkeleton />}
      {error && <p role="alert" className="mt-6 text-sm text-[color:var(--pos-error)]">{error}</p>}
      {!cargando && !error && dias.length === 0 && (
        <EstadoVacio>
          {busqueda || filtroTipo
            ? 'No hay movimientos con ese filtro.'
            : 'Aún no hay movimientos. Aparecen al vender, comprar o ajustar un insumo.'}
        </EstadoVacio>
      )}

      {!cargando &&
        dias.map(([dia, filas]) => (
          <section key={dia} className="mt-5" aria-label={tituloDia(dia, hoy, ayer)}>
            <h2 className="mb-2 px-1 text-sm font-bold text-[color:var(--pos-secundario)] first-letter:uppercase">
              {tituloDia(dia, hoy, ayer)}
            </h2>
            <ul className={LISTA}>
              {filas.map((m) => (
                <li key={m.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold">{m.insumo_nombre}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[color:var(--pos-secundario)]">
                      <span className={`rounded-full px-2 py-0.5 font-semibold ${TIPO_COLOR[m.tipo]}`}>
                        {TIPO_LABEL[m.tipo]}
                      </span>
                      <span className="tabular-nums">{hora(m.created_at)}</span>
                      {motivoTexto(m) && <span className="min-w-0 truncate">{motivoTexto(m)}</span>}
                    </p>
                  </div>
                  <p
                    className={`shrink-0 text-base font-bold tabular-nums ${
                      m.cantidad_g >= 0
                        ? 'text-[color:var(--success-700)] dark:text-[color:var(--success-400)]'
                        : 'text-[color:var(--pos-error)]'
                    }`}
                  >
                    {m.cantidad_g >= 0 ? '+' : ''}
                    {formatCantidad(m.cantidad_g, m.unidad_medida)}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        ))}
    </div>
  );
}
