import Icono, { type NombreIcono } from './Icono';
import { TARJETA } from './estilos';

type Paso = { estado: string; nombre: string; icono: NombreIcono };

const RECIBIDO: Paso = { estado: 'confirmado', nombre: 'Recibido', icono: 'recibido' };
const EN_EL_HORNO: Paso = { estado: 'en_preparacion', nombre: 'En el horno', icono: 'horno' };

const PASOS_DOMICILIO: Paso[] = [
  RECIBIDO,
  EN_EL_HORNO,
  { estado: 'en_camino', nombre: 'En camino', icono: 'moto' },
  { estado: 'entregado', nombre: 'Entregado', icono: 'casa' },
];
const PASOS_RETIRO: Paso[] = [
  RECIBIDO,
  EN_EL_HORNO,
  { estado: 'entregado', nombre: 'Entregado', icono: 'bolsa' },
];

export default function EstadoPedido({
  estado,
  esDomicilio,
}: {
  estado: string;
  esDomicilio: boolean;
}) {
  const pasos = esDomicilio ? PASOS_DOMICILIO : PASOS_RETIRO;
  const actual = Math.max(
    0,
    pasos.findIndex((p) => p.estado === estado),
  );
  return (
    <section aria-label="Estado del pedido" className={`${TARJETA} p-5`}>
      <ol className="grid auto-cols-fr grid-flow-col">
        {pasos.map((paso, i) => (
          <li
            key={paso.estado}
            aria-current={i === actual ? 'step' : undefined}
            className="relative flex flex-col items-center gap-2 text-center text-nota text-tinta-2 not-first:before:absolute not-first:before:top-5 not-first:before:right-1/2 not-first:before:h-0.5 not-first:before:w-full not-first:before:bg-linea aria-[current=step]:text-tinta"
          >
            <span
              className={`relative grid size-10 place-items-center rounded-full ${
                i < actual
                  ? 'bg-exito-suave text-exito'
                  : i === actual
                    ? 'bg-marca-sol text-sobre-sol'
                    : 'bg-relleno'
              }`}
            >
              <Icono nombre={i < actual ? 'check' : paso.icono} tamano={20} />
            </span>
            {paso.nombre}
          </li>
        ))}
      </ol>
    </section>
  );
}
