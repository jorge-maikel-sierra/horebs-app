'use client';

import { useEffect, useRef, useState } from 'react';

const DURACION_MS = 6000;

/** Aviso flotante que no empuja el contenido: se cierra solo, se pausa al pasar el mouse o enfocarlo. */
export default function AvisoRecuperado({ onCerrar }: { onCerrar: () => void }) {
  const [pausado, setPausado] = useState(false);
  // El cierre puede cambiar de identidad en cada render; con la ref el temporizador no se reinicia.
  const cerrar = useRef(onCerrar);
  useEffect(() => {
    cerrar.current = onCerrar;
  });

  useEffect(() => {
    if (pausado) return;
    const t = setTimeout(() => cerrar.current(), DURACION_MS);
    return () => clearTimeout(t);
  }, [pausado]);

  return (
    <div
      role="status"
      aria-live="polite"
      onMouseEnter={() => setPausado(true)}
      onMouseLeave={() => setPausado(false)}
      onFocus={() => setPausado(true)}
      onBlur={() => setPausado(false)}
      className="animate-fade-up pointer-events-auto fixed left-1/2 top-3 z-40 flex w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 items-center justify-between gap-3 rounded-xl border border-[color:var(--pos-aviso)] bg-[color:var(--pos-aviso-suave)] px-4 py-2.5 text-sm font-medium text-[color:var(--pos-aviso)] shadow-lg"
    >
      <span>Recuperamos el pedido que dejaste a medias.</span>
      <button type="button" onClick={onCerrar} aria-label="Cerrar aviso" className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-lg leading-none hover:bg-white/60 focus-visible:outline-2 focus-visible:outline-[color:var(--pos-aviso)]">×</button>
    </div>
  );
}
