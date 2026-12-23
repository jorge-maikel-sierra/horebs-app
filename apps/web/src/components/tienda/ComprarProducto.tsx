'use client';

import { useEffect, useState } from 'react';
import type { ProductoTienda } from '@/lib/menu-tienda';
import BotonAgregar from './BotonAgregar';
import Contador from './Contador';
import OpcionesProducto from './OpcionesProducto';
import { useEleccion } from './useEleccion';

const AVISO_MS = 1500;

/** Las mismas opciones de la hoja del menú, en la ficha del producto. */
export default function ComprarProducto({ producto }: { producto: ProductoTienda }) {
  const eleccion = useEleccion(producto);
  const [agregado, setAgregado] = useState(false);

  useEffect(() => {
    if (!agregado) return;
    const espera = setTimeout(() => setAgregado(false), AVISO_MS);
    return () => clearTimeout(espera);
  }, [agregado]);

  return (
    <div className="grid gap-6 rounded-tarjeta bg-superficie p-4">
      <OpcionesProducto
        producto={producto}
        valor={eleccion.varianteId}
        onCambiar={eleccion.setVarianteId}
      />
      <Contador valor={eleccion.cantidad} onCambiar={eleccion.setCantidad} />
      <BotonAgregar
        total={eleccion.total}
        agregado={agregado}
        onClick={() => {
          eleccion.agregar();
          setAgregado(true);
        }}
      />
    </div>
  );
}
