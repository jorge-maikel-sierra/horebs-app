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
import { BOTON_SECUNDARIO, LISTA, PAGINA } from '@/components/formulario/estilos';
import EncabezadoPagina from '@/components/panel/EncabezadoPagina';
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
      const res = await adminFetch(`/admin/cocina/pedidos/${p.id}`, {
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
    <div className={PAGINA}>
      <EncabezadoPagina
        titulo="Cocina"
        detalle={
          pedidos === null
            ? undefined
            : activos.length === 0
              ? 'Sin comandas'
              : `${activos.length} ${activos.length === 1 ? 'comanda' : 'comandas'} por preparar`
        }
        accion={
          <button type="button" onClick={cargar} className={BOTON_SECUNDARIO}>
            Actualizar
          </button>
        }
      />

      {sinConexion && (
        <p role="alert" className="mt-4 rounded-tarjeta bg-peligro-suave p-4 text-titular text-peligro">
          Sin conexión. Estas comandas pueden estar desactualizadas; seguimos intentando.
        </p>
      )}

      {pedidos === null ? (
        <CargandoSkeleton filas={3} />
      ) : activos.length === 0 ? (
        <EstadoVacio>Todo al día. La próxima comanda aparece aquí sola.</EstadoVacio>
      ) : (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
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

      {listos.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-2 text-titular">Listos para servir o despachar</h2>
          <ul className={LISTA}>
            {listos.map((l) => (
              <li key={l.id} className="flex min-h-14 items-center justify-between gap-3 px-4 py-2">
                <span className="text-titular tabular-nums">#{l.numero}</span>
                <span className="text-apoyo text-tinta-2">
                  {MODALIDAD_COCINA[l.modalidad] ?? l.modalidad}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <AvisoFlotante aviso={aviso} />
    </div>
  );
}
