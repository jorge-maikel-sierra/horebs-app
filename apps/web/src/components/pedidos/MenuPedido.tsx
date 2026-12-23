'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BOTON_REDONDO } from '@/components/formulario/estilos';

export type OpcionMenu = {
  etiqueta: string;
  icono: ReactNode;
  onSelect: () => void;
  deshabilitada?: boolean;
  titulo?: string;
  peligro?: boolean;
};

/** Menú "⋯" de acciones secundarias de una tarjeta de pedido. */
export default function MenuPedido({
  etiqueta,
  opciones,
}: {
  etiqueta: string;
  opciones: OpcionMenu[];
}) {
  const [abierto, setAbierto] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const disparador = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!abierto) return;
    raiz.current
      ?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')
      ?.focus();

    function alTocarFuera(e: PointerEvent) {
      if (!raiz.current?.contains(e.target as Node)) setAbierto(false);
    }
    function alPresionar(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      setAbierto(false);
      disparador.current?.focus();
    }
    document.addEventListener('pointerdown', alTocarFuera);
    window.addEventListener('keydown', alPresionar);
    return () => {
      document.removeEventListener('pointerdown', alTocarFuera);
      window.removeEventListener('keydown', alPresionar);
    };
  }, [abierto]);

  if (opciones.length === 0) return null;

  return (
    <div ref={raiz} className="relative">
      <button
        ref={disparador}
        type="button"
        aria-label={etiqueta}
        aria-haspopup="menu"
        aria-expanded={abierto}
        onClick={() => setAbierto((a) => !a)}
        className={BOTON_REDONDO}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <circle cx="5" cy="12" r="1.8" />
          <circle cx="12" cy="12" r="1.8" />
          <circle cx="19" cy="12" r="1.8" />
        </svg>
      </button>

      {abierto && (
        <div
          role="menu"
          className="animate-desplegar absolute top-full right-0 z-20 mt-1 min-w-60 origin-top-right rounded-tarjeta bg-superficie-alta p-1.5 shadow-flota"
        >
          {opciones.map((o) => (
            <button
              key={o.etiqueta}
              type="button"
              role="menuitem"
              disabled={o.deshabilitada}
              title={o.titulo}
              onClick={() => {
                setAbierto(false);
                o.onSelect();
              }}
              className={`flex w-full items-center min-h-11 gap-2.5 rounded-control px-3 text-left text-apoyo disabled:cursor-not-allowed disabled:opacity-40 ${
                o.peligro
                  ? 'text-peligro hover:bg-peligro-suave'
                  : 'text-tinta hover:bg-relleno'
              }`}
            >
              {o.icono}
              {o.etiqueta}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
