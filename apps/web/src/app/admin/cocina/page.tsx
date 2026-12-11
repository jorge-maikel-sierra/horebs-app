'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';
import { useAviso } from '@/lib/use-aviso';
import {
  estadoAlTerminar,
  esNuevo,
  MODALIDAD_COCINA,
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

interface Listo {
  id: string;
  numero: string;
  modalidad: string;
  hora: number;
}

const MAX_LISTOS = 8;

export default function CocinaPage() {
  const [pedidos, setPedidos] = useState<PedidoCocina[] | null>(null);
  const [sinConexion, setSinConexion] = useState(false);
  const [ahora, setAhora] = useState(() => Date.now());
  const [listos, setListos] = useState<Listo[]>([]);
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
      if (estado !== 'en_preparacion') {
        setListos((l) =>
          [
            { id: p.id, numero: p.numero, modalidad: p.modalidad, hora: Date.now() },
            ...l,
          ].slice(0, MAX_LISTOS),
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

  const activos = useMemo(
    () => ordenarParaCocina(pedidos ?? []),
    [pedidos],
  );

  return (
    <main className="flex-1 bg-[color:var(--pos-fondo)] p-4 text-[color:var(--pos-texto)] sm:p-6 lg:p-8">
      <div className="mx-auto w-full min-w-0 max-w-7xl space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-3xl font-extrabold">Cocina KDS</h1>
            <p className="text-base text-[color:var(--pos-secundario)]">
              Comandas en tiempo real
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-[color:var(--pos-suave)] px-3 py-1.5 text-sm font-bold text-[color:var(--pos-primario)]">
              Pantalla activa
            </span>
            <button
              type="button"
              onClick={cargar}
              className="min-h-11 rounded-xl border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] px-4 text-base font-bold active:scale-95"
            >
              Actualizar
            </button>
          </div>
        </header>

        {sinConexion && (
          <p
            role="alert"
            className="rounded-xl border-2 border-[color:var(--pos-error)] bg-[color:var(--pos-error-suave)] p-3 text-lg font-bold text-[color:var(--pos-error)]"
          >
            Sin conexión. Los pedidos que ves pueden estar desactualizados;
            seguimos intentando.
          </p>
        )}

        {pedidos === null ? (
          <CargandoSkeleton filas={3} />
        ) : (
          <section className="rounded-2xl bg-[color:var(--pos-lateral)] p-4 text-white sm:p-5">
            <h2 className="mb-4 text-lg font-extrabold">
              {activos.length}{' '}
              {activos.length === 1 ? 'comanda activa' : 'comandas activas'}
            </h2>
            {activos.length === 0 ? (
              <p className="rounded-xl border border-white/15 p-6 text-center text-base font-semibold text-white/70">
                No hay comandas. Todo al día.
              </p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {activos.map((p) => (
                  <TarjetaCocina
                    key={p.id}
                    pedido={p}
                    ahora={ahora}
                    ocupado={ocupadoId === p.id}
                    confirmando={confirmandoId === p.id}
                    onAccion={() => alTocar(p)}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        <section className="rounded-2xl border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] p-4 sm:p-5">
          <h2 className="mb-3 text-lg font-extrabold">
            Listos para servir o despachar
          </h2>
          {listos.length === 0 ? (
            <EstadoVacio>Aquí aparecen las comandas que marques listas.</EstadoVacio>
          ) : (
            <ul className="space-y-2">
              {listos.map((l) => (
                <li
                  key={l.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[color:var(--pos-borde)] px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="font-extrabold">#{l.numero}</p>
                    <p className="text-sm text-[color:var(--pos-secundario)]">
                      {MODALIDAD_COCINA[l.modalidad] ?? l.modalidad}
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-100 px-3 py-1 text-sm font-bold text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                    Listo
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <AvisoFlotante aviso={aviso} />
    </main>
  );
}
