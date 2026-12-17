import type { ReactNode } from 'react';
import Icono, { type NombreIcono } from '@/components/tienda/Icono';
import { TARJETA } from '@/components/tienda/estilos';
import { formatPrecio } from '@/lib/formato';
import { NEGOCIO } from '@/lib/negocio';

const DATOS: { icono: NombreIcono; titulo: string; detalle: ReactNode }[] = [
  {
    icono: 'moto',
    titulo: `Domicilio por ${formatPrecio(NEGOCIO.costoDomicilio)}`,
    detalle: `A ${NEGOCIO.coberturaDomicilio}, en ${NEGOCIO.tiempoEntrega}.`,
  },
  {
    icono: 'tienda',
    titulo: 'O la recoges en el local',
    detalle: `${NEGOCIO.direccion}. Sin costo adicional.`,
  },
  {
    icono: 'efectivo',
    titulo: 'Pagas como prefieras',
    detalle: `Efectivo, transferencia a ${NEGOCIO.transferencia.banco} o tarjeta.`,
  },
  {
    icono: 'check',
    titulo: 'Sin crear cuenta',
    detalle: 'Armas el pedido, dejas tus datos y lo confirmas por WhatsApp.',
  },
];

export default function ComoFunciona() {
  return (
    <section aria-labelledby="titulo-como" className="mt-10">
      <h2 id="titulo-como" className="text-titulo-hoja">
        Cómo te llega
      </h2>
      <ul className={`${TARJETA} mt-3 grid gap-x-6 gap-y-5 p-5 sm:grid-cols-2`}>
        {DATOS.map((d) => (
          <li key={d.titulo} className="flex gap-3.5">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-relleno">
              <Icono nombre={d.icono} />
            </span>
            <div className="min-w-0">
              <h3 className="text-titular">{d.titulo}</h3>
              <p className="text-apoyo text-tinta-2">{d.detalle}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
