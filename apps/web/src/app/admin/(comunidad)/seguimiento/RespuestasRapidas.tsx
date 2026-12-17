'use client';

import { useState } from 'react';
import GestorRespuestas from './GestorRespuestas';
import type { RespuestaRapida } from './tipos';
import type { Rapidas } from './use-respuestas-rapidas';

export default function PanelRespuestas({
  sugeridas,
  rapidas,
  onElegir,
}: {
  sugeridas: RespuestaRapida[];
  rapidas: Rapidas;
  onElegir: (texto: string) => void;
}) {
  const [gestionando, setGestionando] = useState(false);
  return (
    <div className="mb-2 overflow-hidden rounded-tarjeta bg-fondo">
      <ul className="max-h-52 overflow-y-auto">
        {sugeridas.map((r) => (
          <li key={r.id}>
            <button
              type="button"
              onClick={() => onElegir(r.texto)}
              className="block min-h-11 w-full px-4 py-2 text-left hover:bg-relleno"
            >
              <span className="text-apoyo font-semibold text-acento-tinta">
                /{r.atajo}
              </span>
              <span className="block truncate text-apoyo text-tinta">
                {r.texto}
              </span>
            </button>
          </li>
        ))}
        {sugeridas.length === 0 && (
          <li className="px-4 py-3 text-apoyo text-tinta-2">
            {rapidas.error ?? 'No hay respuestas con ese atajo.'}
          </li>
        )}
      </ul>
      <button
        type="button"
        onClick={() => setGestionando(true)}
        className="min-h-11 w-full border-t border-linea px-4 text-apoyo font-semibold text-tinta"
      >
        Crear o editar respuestas
      </button>
      {gestionando && (
        <GestorRespuestas rapidas={rapidas} onCerrar={() => setGestionando(false)} />
      )}
    </div>
  );
}
