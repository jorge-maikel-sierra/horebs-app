'use client';

import { useState } from 'react';
import { BOTON_SECUNDARIO } from '@/components/formulario/estilos';

function IconCopiar() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="9" width="12" height="12" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </svg>
  );
}

function IconListo() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 6 9 17l-5-5" />
    </svg>
  );
}

const CLASE_PANEL = `${BOTON_SECUNDARIO} shrink-0 gap-1.5`;

export default function BotonCopiar({
  texto,
  className = CLASE_PANEL,
}: {
  texto: string;
  /** Reemplaza el estilo del panel: la tienda usa el suyo. */
  className?: string;
}) {
  const [copiado, setCopiado] = useState(false);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 1800);
    } catch {
      // Sin permiso de portapapeles — el número ya está visible para copiar a mano.
    }
  }

  return (
    <button
      type="button"
      onClick={copiar}
      className={className}
    >
      {copiado ? <IconListo /> : <IconCopiar />}
      {copiado ? 'Copiado' : 'Copiar'}
    </button>
  );
}
