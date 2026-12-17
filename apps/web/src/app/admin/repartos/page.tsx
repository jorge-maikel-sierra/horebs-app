'use client';

import { useState } from 'react';
import CargandoSkeleton from '@/components/CargandoSkeleton';
import EstadoVacio from '@/components/EstadoVacio';
import Segmentado from '@/components/formulario/Segmentado';
import { PAGINA } from '@/components/formulario/estilos';
import EncabezadoPagina from '@/components/panel/EncabezadoPagina';
import TarjetaReparto from '@/components/repartos/TarjetaReparto';
import { formatPrecio } from '@/lib/formato';
import { efectivoRecibido, terminado } from '@/lib/repartos';
import { useRepartos } from '@/lib/use-repartos';

type Filtro = 'pendientes' | 'terminadas';

/** Lo que tiene que llevar el domiciliario y lo que ya llevó hoy. */
export default function RepartosPage() {
  const { repartos, error, recargar } = useRepartos();
  const [filtro, setFiltro] = useState<Filtro>('pendientes');
  const pendientes = (repartos ?? []).filter((r) => !terminado(r));
  const terminadas = (repartos ?? []).filter(terminado).reverse();
  const visibles = filtro === 'pendientes' ? pendientes : terminadas;
  const efectivo = efectivoRecibido(terminadas);

  return (
    <div className={PAGINA}>
      <EncabezadoPagina
        titulo="Entregas"
        detalle={efectivo > 0 ? `Hoy cobraste ${formatPrecio(efectivo)} en efectivo` : 'Los domicilios que te asignaron'}
      />
      <div className="mt-4">
        <Segmentado
          unaFilaEnMovil
          etiqueta="Qué entregas ver"
          valor={filtro}
          onCambiar={setFiltro}
          opciones={[
            { valor: 'pendientes', texto: 'Por entregar', conteo: repartos ? pendientes.length : undefined },
            { valor: 'terminadas', texto: 'Terminadas', conteo: repartos ? terminadas.length : undefined },
          ]}
        />
      </div>
      {error && (
        <p role="alert" className="mt-4 text-apoyo text-peligro">
          {error}
        </p>
      )}
      {repartos === null && !error && <CargandoSkeleton filas={3} />}
      {repartos && visibles.length === 0 && (
        <EstadoVacio>
          {filtro === 'pendientes'
            ? 'No tienes domicilios por entregar. Cuando te asignen uno, aparece aquí.'
            : 'Hoy no has terminado ninguna entrega.'}
        </EstadoVacio>
      )}
      <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
        {visibles.map((r) => (
          <li key={r.id} className="min-w-0">
            <TarjetaReparto reparto={r} onCambio={recargar} />
          </li>
        ))}
      </ul>
    </div>
  );
}
