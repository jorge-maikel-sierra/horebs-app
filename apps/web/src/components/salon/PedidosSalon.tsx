'use client';

import { useState } from 'react';
import CargandoSkeleton from '@/components/CargandoSkeleton';
import EstadoVacio from '@/components/EstadoVacio';
import Segmentado from '@/components/formulario/Segmentado';
import { PAGINA, TARJETA } from '@/components/formulario/estilos';
import EncabezadoPagina from '@/components/panel/EncabezadoPagina';
import { estaAbierto } from '@/lib/salon';
import { useSalon } from '@/lib/use-salon';
import FichaPedido from './FichaPedido';

type Filtro = 'abiertos' | 'cobrados';

/** Todos los pedidos de mesa del día, para el mesero. */
export default function PedidosSalon() {
  const { pedidos, error, recargar } = useSalon();
  const [filtro, setFiltro] = useState<Filtro>('abiertos');
  const abiertos = (pedidos ?? []).filter(estaAbierto);
  const cobrados = (pedidos ?? []).filter((p) => !estaAbierto(p));
  const visibles = filtro === 'abiertos' ? abiertos : cobrados;

  return (
    <div className={PAGINA}>
      <EncabezadoPagina titulo="Pedidos" detalle="Los de las mesas, hoy" />
      <div className="mt-4">
        <Segmentado
          unaFilaEnMovil
          etiqueta="Qué pedidos ver"
          valor={filtro}
          onCambiar={setFiltro}
          opciones={[
            { valor: 'abiertos', texto: 'Abiertos', conteo: pedidos ? abiertos.length : undefined },
            { valor: 'cobrados', texto: 'Cobrados', conteo: pedidos ? cobrados.length : undefined },
          ]}
        />
      </div>
      {error && (
        <p role="alert" className="mt-4 text-apoyo text-peligro">
          {error}
        </p>
      )}
      {pedidos === null && !error && <CargandoSkeleton filas={3} />}
      {pedidos && visibles.length === 0 && (
        <EstadoVacio>
          {filtro === 'abiertos' ? 'No hay pedidos abiertos en las mesas.' : 'Hoy no se ha cobrado ninguna mesa.'}
        </EstadoVacio>
      )}
      <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
        {visibles.map((p) => (
          <li key={p.id} className={TARJETA}>
            <FichaPedido conMesa pedido={p} onCancelado={() => void recargar()} />
          </li>
        ))}
      </ul>
    </div>
  );
}
