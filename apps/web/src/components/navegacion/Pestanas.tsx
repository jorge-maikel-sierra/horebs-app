'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import Globo from './Globo';

export type Pestana = {
  href: string;
  label: string;
  /** Nombre para teléfono. */
  corto?: string;
  activa: boolean;
  avisos?: number;
  /** Qué cuenta el número, para el lector de pantalla. */
  avisosDe?: string;
  urgente?: boolean;
  transiciones?: string[];
};

/** Secciones hermanas dentro de una página: una sola forma en todo el panel. */
export default function Pestanas({ etiqueta, items }: { etiqueta: string; items: Pestana[] }) {
  const activaRef = useRef<HTMLAnchorElement>(null);
  const actual = items.find((i) => i.activa)?.href;

  useEffect(() => {
    activaRef.current?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [actual]);

  return (
    <nav aria-label={etiqueta} className="min-w-0 max-w-full print:hidden">
      <ul className="flex w-fit max-w-full gap-1 overflow-x-auto rounded-full bg-relleno p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {items.map((t) => {
          const n = t.avisos ?? 0;
          return (
            <li key={t.href} className="shrink-0">
              <Link
                ref={t.activa ? activaRef : undefined}
                href={t.href}
                transitionTypes={t.transiciones}
                aria-current={t.activa ? 'page' : undefined}
                aria-label={n > 0 && t.avisosDe ? `${t.label}, ${n} ${t.avisosDe}` : t.label}
                className={`flex h-11 items-center gap-2 rounded-full px-4 text-apoyo whitespace-nowrap transition-colors ${
                  t.activa
                    ? 'bg-pastilla font-semibold text-tinta shadow-(--sombra-pastilla)'
                    : 'text-tinta-2 hover:text-tinta'
                }`}
              >
                <span className="sm:hidden">{t.corto ?? t.label}</span>
                <span className="hidden sm:inline">{t.label}</span>
                <Globo n={n} urgente={t.urgente} />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
