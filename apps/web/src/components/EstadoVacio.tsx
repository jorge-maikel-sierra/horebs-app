import type { ReactNode } from 'react';
import Icono from '@/components/tienda/Icono';

/** Nada que mostrar. Con `accion`, dice también qué hacer para llenarlo. */
export default function EstadoVacio({
  children,
  icon,
  accion,
}: {
  children: ReactNode;
  icon?: ReactNode;
  accion?: ReactNode;
}) {
  return (
    <div className="mt-4 flex flex-col items-center gap-3 rounded-tarjeta bg-superficie px-6 py-10 text-center">
      <span className="text-tinta-2">{icon ?? <Icono nombre="check" tamano={28} />}</span>
      <div className="max-w-sm text-apoyo text-tinta-2">{children}</div>
      {accion}
    </div>
  );
}
