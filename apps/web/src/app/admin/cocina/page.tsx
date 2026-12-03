'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';
import { useAviso } from '@/lib/use-aviso';
import {
  estadoAlTerminar,
  esNuevo,
  ordenarParaCocina,
  type PedidoCocina,
} from '@/lib/cocina';
import AvisoFlotante from '@/components/AvisoFlotante';
import CargandoSkeleton from '@/components/CargandoSkeleton';
import EstadoVacio from '@/components/EstadoVacio';
import TarjetaCocina from '@/components/cocina/TarjetaCocina';

const REFRESCO_MS = 15_000;
const RELOJ_MS = 20_000;
const CONFIRMAR_MS = 4_000;

type Pestana = 'nuevos' | 'horno';

function Pestanas({
  actual,
  nuevos,
  horno,
  onCambiar,
}: {
  actual: Pestana;
  nuevos: number;
  horno: number;
  onCambiar: (p: Pestana) => void;
}) {
  const base =
    'flex min-h-14 flex-1 items-center justify-center gap-2 rounded-xl text-lg font-extrabold transition-colors';
  const activo = 'bg-brand-navy text-white';
  const inactivo =
    'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200';
  const cuenta = (n: number) => (
    <span className="rounded-full bg-white/25 px-2.5 py-0.5 text-base tabular-nums">
      {n}
    </span>
  );
  return (
    <div className="sticky top-0 z-10 -mx-4 mb-4 flex gap-2 bg-white/95 px-4 py-2 backdrop-blur md:hidden dark:bg-zinc-950/95">
      <button
        type="button"
        aria-pressed={actual === 'nuevos'}
        onClick={() => onCambiar('nuevos')}
        className={`${base} ${actual === 'nuevos' ? activo : inactivo}`}
      >
        Por empezar {cuenta(nuevos)}
      </button>
      <button
        type="button"
        aria-pressed={actual === 'horno'}
        onClick={() => onCambiar('horno')}
        className={`${base} ${actual === 'horno' ? activo : inactivo}`}
      >
        En el horno {cuenta(horno)}
      </button>
    </div>
  );
}

function Columna({
  titulo,
  visible,
  vacio,
  children,
  cantidad,
}: {
  titulo: string;
  visible: boolean;
  vacio: string;
  children: React.ReactNode;
  cantidad: number;
}) {
  return (
    <section className={`${visible ? 'block' : 'hidden'} min-w-0 md:block`}>
      <h2 className="mb-3 hidden items-center gap-2 text-xl font-extrabold text-zinc-900 md:flex dark:text-zinc-50">
        {titulo}
        <span className="rounded-full bg-brand-navy px-3 py-0.5 text-base text-white tabular-nums">
          {cantidad}
        </span>
      </h2>
      {cantidad === 0 ? (
        <EstadoVacio>{vacio}</EstadoVacio>
      ) : (
        <div className="grid gap-4 2xl:grid-cols-2">{children}</div>
      )}
    </section>
  );
}

export default function CocinaPage() {
  const [pedidos, setPedidos] = useState<PedidoCocina[] | null>(null);
  const [sinConexion, setSinConexion] = useState(false);
  const [ahora, setAhora] = useState(() => Date.now());
  const [pestana, setPestana] = useState<Pestana>('nuevos');
  const [ocupadoId, setOcupadoId] = useState<string | null>(null);
  const [confirmandoId, setConfirmandoId] = useState<string | null>(null);
  const { aviso, mostrar } = useAviso();

  const cargar = useCallback(async () => {
    try {
      const res = await adminFetch('/admin/cocina/pedidos');
      if (!res.ok) throw new Error('fallo');
      setPedidos(await res.json());
      setSinConexion(false);
    } catch {
      setSinConexion(true);
    } finally {
      setAhora(Date.now());
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial y refresco periódico
    cargar();
    const refresco = setInterval(cargar, REFRESCO_MS);
    const reloj = setInterval(() => setAhora(Date.now()), RELOJ_MS);
    const alVolver = () => {
      if (document.visibilityState === 'visible') cargar();
    };
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      clearInterval(refresco);
      clearInterval(reloj);
      document.removeEventListener('visibilitychange', alVolver);
    };
  }, [cargar]);

  useEffect(() => {
    if (!confirmandoId) return;
    const t = setTimeout(() => setConfirmandoId(null), CONFIRMAR_MS);
    return () => clearTimeout(t);
  }, [confirmandoId]);

  async function cambiarEstado(p: PedidoCocina, estado: string) {
    setOcupadoId(p.id);
    try {
      const res = await adminFetch(`/admin/pedidos/${p.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ estado }),
      });
      if (!res.ok) {
        throw new Error(
          await leerErrorApi(res, 'No se pudo cambiar el pedido.'),
        );
      }
      mostrar(
        estado === 'en_preparacion'
          ? `#${p.numero} está en el horno`
          : `#${p.numero} listo`,
      );
    } catch (err) {
      mostrar(
        err instanceof Error ? err.message : 'No se pudo cambiar el pedido.',
        true,
      );
    } finally {
      setOcupadoId(null);
      setConfirmandoId(null);
      await cargar();
    }
  }

  function alTocar(p: PedidoCocina) {
    if (esNuevo(p)) {
      cambiarEstado(p, 'en_preparacion');
    } else if (confirmandoId === p.id) {
      cambiarEstado(p, estadoAlTerminar(p));
    } else {
      setConfirmandoId(p.id);
    }
  }

  const { nuevos, horno } = useMemo(() => {
    const ordenados = ordenarParaCocina(pedidos ?? []);
    return {
      nuevos: ordenados.filter(esNuevo),
      horno: ordenados.filter((p) => !esNuevo(p)),
    };
  }, [pedidos]);

  const tarjeta = (p: PedidoCocina) => (
    <TarjetaCocina
      key={p.id}
      pedido={p}
      ahora={ahora}
      ocupado={ocupadoId === p.id}
      confirmando={confirmandoId === p.id}
      onAccion={() => alTocar(p)}
    />
  );

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <header className="mb-4 flex items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-extrabold text-zinc-900 dark:text-zinc-50">
            Cocina
          </h1>
          <p className="text-base text-zinc-600 dark:text-zinc-400">
            Se actualiza sola cada pocos segundos.
          </p>
        </div>
        <button
          type="button"
          onClick={cargar}
          className="min-h-12 rounded-xl border border-zinc-300 px-4 text-base font-bold text-zinc-800 active:scale-95 dark:border-zinc-600 dark:text-zinc-100"
        >
          Actualizar
        </button>
      </header>

      {sinConexion && (
        <p
          role="alert"
          className="mb-4 rounded-xl border-2 border-red-500 bg-red-50 p-3 text-lg font-bold text-red-900 dark:bg-red-950/40 dark:text-red-100"
        >
          Sin conexión. Los pedidos que ves pueden estar desactualizados;
          seguimos intentando.
        </p>
      )}

      {pedidos === null ? (
        <CargandoSkeleton filas={3} />
      ) : (
        <>
          <Pestanas
            actual={pestana}
            nuevos={nuevos.length}
            horno={horno.length}
            onCambiar={setPestana}
          />
          <div className="grid gap-6 md:grid-cols-2">
            <Columna
              titulo="Por empezar"
              visible={pestana === 'nuevos'}
              cantidad={nuevos.length}
              vacio="No hay pedidos nuevos. Todo al día."
            >
              {nuevos.map(tarjeta)}
            </Columna>
            <Columna
              titulo="En el horno"
              visible={pestana === 'horno'}
              cantidad={horno.length}
              vacio="No hay pizzas en el horno."
            >
              {horno.map(tarjeta)}
            </Columna>
          </div>
        </>
      )}

      <AvisoFlotante aviso={aviso} />
    </main>
  );
}
