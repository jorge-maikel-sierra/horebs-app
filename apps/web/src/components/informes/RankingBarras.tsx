'use client';

import { useState, type ReactNode } from 'react';
import { formatPrecio } from '@/lib/formato';
import { COLOR_MARCA, type TonoGrafico } from '@/components/informes/GraficoColumnas';

export type FilaRanking = {
  clave: string;
  etiqueta: string;
  /** Texto secundario junto a la etiqueta, ej. el teléfono del cliente. */
  extra?: string;
  valor: number;
  detalle: ReactNode;
};

/** Filas visibles en teléfono antes de "Ver todos"; desde tablet se ven todas. */
const LIMITE_TELEFONO = 5;

/**
 * Lista de barras horizontales: rankings numerados (productos, clientes) y
 * desgloses sin número. Las barras se escalan contra el mayor valor, no
 * contra el total, para que el líder llene la fila.
 */
export default function RankingBarras({
  filas,
  tono,
  numerado = false,
  vacio,
  formato = formatPrecio,
}: {
  filas: FilaRanking[];
  tono: TonoGrafico;
  numerado?: boolean;
  vacio: string;
  formato?: (n: number) => string;
}) {
  const [expandido, setExpandido] = useState(false);
  if (filas.length === 0) {
    return <p className="text-apoyo text-tinta-2">{vacio}</p>;
  }
  const max = Math.max(1, ...filas.map((f) => f.valor));
  const Lista = numerado ? 'ol' : 'ul';
  const sobran = filas.length > LIMITE_TELEFONO;

  return (
    <>
      <Lista className="space-y-3">
        {filas.map((f, idx) => (
          <li
            key={f.clave}
            className={`${numerado ? 'flex items-center gap-3' : 'block'} ${
              idx >= LIMITE_TELEFONO && !expandido ? 'hidden! @2xl:flex!' : ''
            }`}
          >
            {numerado && (
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-acento-suave text-nota font-semibold text-acento-tinta">
                {idx + 1}
              </span>
            )}
            <div className="min-w-0 flex-1">
              {/* Hasta dos líneas: los nombres de anuncios y campañas de Meta
                  son largos y en una sola línea se perdía lo que los distingue. */}
              <div className="flex items-start justify-between gap-2 text-apoyo">
                <span
                  className={`line-clamp-2 [overflow-wrap:anywhere] font-medium ${numerado ? 'text-tinta' : 'text-tinta'}`}
                >
                  {f.etiqueta}
                  {f.extra && (
                    <span className="ml-1.5 text-nota font-normal text-tinta-2">
                      {f.extra}
                    </span>
                  )}
                </span>
                <span className="shrink-0 font-semibold text-tinta tabular-nums">
                  {formato(f.valor)}
                </span>
              </div>
              <div
                className={`mt-1 w-full overflow-hidden rounded-r-[4px] bg-relleno ${numerado ? 'h-1.5' : 'h-2'}`}
              >
                <div
                  className={`h-full origin-left rounded-r-[4px] transition-[width,scale] duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] starting:scale-x-0 motion-reduce:transition-none ${COLOR_MARCA[tono]}`}
                  style={{ width: `${(f.valor / max) * 100}%` }}
                />
              </div>
              <span className="text-nota text-tinta-2">{f.detalle}</span>
            </div>
          </li>
        ))}
      </Lista>
      {sobran && (
        <button
          type="button"
          onClick={() => setExpandido((e) => !e)}
          aria-expanded={expandido}
          className="mt-3 h-11 w-full rounded-control text-apoyo font-semibold text-tinta-2 transition-colors hover:border-acento-tinta hover:text-acento-tinta @2xl:hidden bg-relleno"
        >
          {expandido ? 'Ver menos' : `Ver los ${filas.length}`}
        </button>
      )}
    </>
  );
}
