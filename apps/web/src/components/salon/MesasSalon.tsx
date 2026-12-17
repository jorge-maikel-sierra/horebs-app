'use client';

import { useState } from 'react';
import Link from 'next/link';
import CargandoSkeleton from '@/components/CargandoSkeleton';
import EstadoVacio from '@/components/EstadoVacio';
import ModalBase from '@/components/ModalBase';
import { BOTON_PRINCIPAL, PAGINA } from '@/components/formulario/estilos';
import EncabezadoPagina from '@/components/panel/EncabezadoPagina';
import { formatPrecio } from '@/lib/formato';
import { estaAbierto, estadoSalon, rutaTomarPedido, type MesaSalon, type PedidoSalon } from '@/lib/salon';
import { useSalon } from '@/lib/use-salon';
import FichaPedido from './FichaPedido';

const MESA = 'presionable flex min-h-32 w-full flex-col rounded-tarjeta p-4 text-left';

function Mesa({ m, abiertos, onVer }: { m: MesaSalon; abiertos: PedidoSalon[]; onVer: () => void }) {
  if (abiertos.length === 0) {
    return (
      <Link href={rutaTomarPedido(m.nombre)} className={`${MESA} bg-superficie`}>
        <span className="truncate text-titular">{m.nombre}</span>
        <span className="mt-auto text-apoyo text-exito">Libre</span>
        <span className="text-nota text-tinta-2">{m.capacidad} personas · tomar pedido</span>
      </Link>
    );
  }
  // El más nuevo va primero: es el que el mesero está esperando.
  const [ultimo] = abiertos;
  return (
    <button type="button" onClick={onVer} className={`${MESA} bg-aviso-suave text-aviso`}>
      <span className="truncate text-titular">{m.nombre}</span>
      <span className="mt-auto text-titulo-hoja tabular-nums">
        {formatPrecio(abiertos.reduce((suma, p) => suma + p.total, 0))}
      </span>
      <span className="text-nota">
        {estadoSalon(ultimo).texto}
        {abiertos.length > 1 && ` · ${abiertos.length} pedidos`}
      </span>
    </button>
  );
}

/** El plano del salón para el mesero: tocar una mesa toma el pedido o muestra cómo va. */
export default function MesasSalon() {
  const { mesas, pedidos, error, recargar } = useSalon();
  const [viendo, setViendo] = useState<string | null>(null);

  const abiertosDe = (mesa: string) => (pedidos ?? []).filter((p) => p.mesa === mesa && estaAbierto(p));
  const ocupadas = mesas?.filter((m) => abiertosDe(m.nombre).length > 0).length ?? 0;
  const pedidosVistos = viendo ? abiertosDe(viendo) : [];

  return (
    <div className={PAGINA}>
      <EncabezadoPagina
        titulo="Mesas"
        detalle={mesas?.length ? `${ocupadas} de ${mesas.length} ocupadas` : undefined}
      />
      {error && (
        <p role="alert" className="mt-4 text-apoyo text-peligro">
          {error}
        </p>
      )}
      {mesas === null && !error && <CargandoSkeleton filas={3} />}
      {mesas?.length === 0 && (
        <EstadoVacio>Todavía no hay mesas. Pídele al administrador que las agregue.</EstadoVacio>
      )}
      {mesas && mesas.length > 0 && (
        <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-5">
          {mesas.map((m) => (
            <li key={m.id} className="flex min-w-0">
              <Mesa m={m} abiertos={abiertosDe(m.nombre)} onVer={() => setViendo(m.nombre)} />
            </li>
          ))}
        </ul>
      )}

      {viendo && (
        <ModalBase
          titulo={viendo}
          subtitulo="La cuenta se cobra en la caja."
          ancho="sm"
          onCerrar={() => setViendo(null)}
          pie={
            <Link href={rutaTomarPedido(viendo)} className={`${BOTON_PRINCIPAL} w-full`}>
              Pedir algo más
            </Link>
          }
        >
          {pedidosVistos.length === 0 ? (
            <p className="py-4 text-apoyo text-tinta-2">Esta mesa ya no tiene pedidos abiertos.</p>
          ) : (
            <ul className="space-y-6">
              {pedidosVistos.map((p) => (
                <li key={p.id}>
                  <FichaPedido pedido={p} onCancelado={() => void recargar()} />
                </li>
              ))}
            </ul>
          )}
        </ModalBase>
      )}
    </div>
  );
}
