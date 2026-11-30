'use client';

import { useId, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { tiposTransicion, indiceRuta, RUTAS_MARKETING, type RutaMarketing } from '@/lib/marketing-rutas';

/** Enlace con subenlaces en la barra lateral. Dentro de la sección se abre solo. */
export default function GrupoNav({
  label,
  icono,
  rutas,
  pathname,
  onNavigate,
}: {
  label: string;
  icono: ReactNode;
  rutas: RutaMarketing[];
  pathname: string;
  onNavigate: () => void;
}) {
  const dentro = indiceRuta(pathname) !== -1;
  const [eleccion, setEleccion] = useState<boolean | null>(null);
  const abierto = eleccion ?? dentro;
  const id = useId();

  return (
    <div>
      <button
        type="button"
        onClick={() => setEleccion(!abierto)}
        aria-expanded={abierto}
        aria-controls={id}
        className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors hover:bg-zinc-100 dark:hover:bg-zinc-900 ${
          dentro ? 'text-accent-ink' : 'text-zinc-600 dark:text-zinc-400'
        }`}
      >
        <span className="shrink-0">{icono}</span>
        <span className="truncate">{label}</span>
        <svg
          width="14"
          height="14"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          className={`ml-auto shrink-0 transition-transform duration-200 ${abierto ? 'rotate-90' : ''}`}
        >
          <path d="m9 6 6 6-6 6" />
        </svg>
      </button>
      {/* grid-rows 0fr→1fr: anima la altura sin medirla. `inert` saca los
          enlaces ocultos del orden de tabulación. */}
      <div
        id={id}
        inert={!abierto}
        className={`grid transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none ${
          abierto ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
        }`}
      >
        <ul className="ml-5 min-h-0 overflow-hidden border-l border-zinc-200 pl-2 dark:border-zinc-800">
          {rutas.map((r) => {
            const sel = RUTAS_MARKETING[indiceRuta(pathname)]?.href === r.href;
            return (
              <li key={r.href} className="pt-0.5">
                <Link
                  href={r.href}
                  transitionTypes={tiposTransicion(pathname, r.href)}
                  onClick={onNavigate}
                  aria-current={sel ? 'page' : undefined}
                  className={`block truncate rounded-lg px-3 py-2 text-sm transition-colors ${
                    sel
                      ? 'btn-gradient font-semibold text-white shadow-sm'
                      : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900'
                  }`}
                >
                  {r.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
