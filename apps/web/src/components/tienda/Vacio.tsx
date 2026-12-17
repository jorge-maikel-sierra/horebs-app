import type { ReactNode } from 'react';
import Icono, { type NombreIcono } from './Icono';

/** Pantalla o lista sin contenido: qué pasa y cuál es el siguiente paso. */
export default function Vacio({
  icono,
  titulo,
  children,
  accion,
}: {
  icono: NombreIcono;
  /** Se omite cuando la página ya tiene su propio título. */
  titulo?: string;
  children: ReactNode;
  accion?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center py-12 text-center">
      <span className="grid size-16 place-items-center rounded-full bg-relleno text-tinta-2">
        <Icono nombre={icono} tamano={28} />
      </span>
      {titulo && <h1 className="mt-4 text-titulo-hoja">{titulo}</h1>}
      <p className="mt-2 max-w-sm text-tinta-2">{children}</p>
      {accion && <div className="mt-6 flex flex-wrap justify-center gap-3">{accion}</div>}
    </div>
  );
}
