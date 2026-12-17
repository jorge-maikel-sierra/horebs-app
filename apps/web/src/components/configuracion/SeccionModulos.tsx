'use client';

import { useId, useState } from 'react';
import ModuloIcono from '@/components/ModuloIcono';
import Interruptor from '@/components/formulario/Interruptor';
import { TARJETA } from '@/components/formulario/estilos';
import { MODULOS, type ModuloId } from '@/lib/modulos';
import { useModulos } from '@/lib/use-modulos';

export default function SeccionModulos({
  onAviso,
}: {
  onAviso: (texto: string, error?: boolean) => void;
}) {
  const uid = useId();
  const { cargando, activo, cambiar } = useModulos();
  const [pendiente, setPendiente] = useState<ModuloId | null>(null);

  async function alternar(id: ModuloId, etiqueta: string) {
    if (pendiente) return;
    const nuevo = !activo(id);
    setPendiente(id);
    const ok = await cambiar(id, nuevo);
    setPendiente(null);
    onAviso(
      ok
        ? `Módulo ${etiqueta} ${nuevo ? 'activado' : 'desactivado'}`
        : `No se pudo cambiar ${etiqueta}. Inténtalo de nuevo.`,
      !ok,
    );
  }

  return (
    <section className={TARJETA} aria-labelledby={`${uid}-titulo`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2
            id={`${uid}-titulo`}
            className="text-titular text-tinta"
          >
            Módulos del panel
          </h2>
          <p className="mt-1 max-w-xl text-apoyo text-tinta-2">
            Apaga lo que no usas: se oculta del menú para todo el equipo y sus
            datos se conservan. La página y el bot no cambian.
          </p>
        </div>
      </div>

      <ul className="mt-4 divide-y divide-linea">
        {MODULOS.map((m) => {
          const encendido = activo(m.id);
          const idBase = `${uid}-${m.id}`;
          return (
            <li key={m.id} className="flex items-center gap-3 py-3 sm:gap-4">
              <span
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-control ${
                  encendido
                    ? 'bg-relleno text-tinta'
                    : 'bg-relleno text-tinta-2'
                }`}
              >
                <ModuloIcono id={m.id} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span
                    id={`${idBase}-nombre`}
                    className="text-titular"
                  >
                    {m.etiqueta}
                  </span>
                </p>
                <p
                  id={`${idBase}-desc`}
                  className="mt-0.5 text-nota text-tinta-2"
                >
                  {m.descripcion}
                </p>
              </div>
              <Interruptor
                encendido={encendido}
                etiquetadoPor={`${idBase}-nombre`}
                descritoPor={`${idBase}-desc`}
                deshabilitado={cargando || pendiente !== null}
                onCambiar={() => alternar(m.id, m.etiqueta)}
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
