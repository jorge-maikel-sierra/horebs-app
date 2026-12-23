'use client';

import { useRef } from 'react';
import { nombreVisible, type ProductoTienda } from '@/lib/menu-tienda';
import BotonAgregar from './BotonAgregar';
import Contador from './Contador';
import Hoja, { type ControlHoja } from './Hoja';
import OpcionesProducto from './OpcionesProducto';
import { useEleccion } from './useEleccion';

export default function HojaProducto({
  producto,
  onCerrar,
}: {
  producto: ProductoTienda;
  onCerrar: () => void;
}) {
  const hoja = useRef<ControlHoja>(null);
  const eleccion = useEleccion(producto);

  return (
    <Hoja
      ref={hoja}
      titulo={nombreVisible(producto)}
      onCerrar={onCerrar}
      pie={
        <BotonAgregar
          total={eleccion.total}
          onClick={() => {
            eleccion.agregar();
            hoja.current?.cerrar();
          }}
        />
      }
    >
      {producto.descripcion && (
        <p className="text-apoyo text-tinta-2">{producto.descripcion}</p>
      )}
      <OpcionesProducto
        producto={producto}
        valor={eleccion.varianteId}
        onCambiar={eleccion.setVarianteId}
      />
      <Contador valor={eleccion.cantidad} onCambiar={eleccion.setCantidad} />
    </Hoja>
  );
}
