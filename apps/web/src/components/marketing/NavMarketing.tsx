'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion, useReducedMotion } from 'motion/react';
import { RUTAS_MARKETING, indiceRuta, tiposTransicion } from '@/lib/marketing-rutas';
import { tocar } from '@/lib/retroalimentacion';
import { useModulos } from '@/lib/use-modulos';

/**
 * Subenlaces de Marketing. No es fija a propósito: cada sección ya tiene su
 * barra de pestañas y período pegada arriba, y dos barras fijas se pisan.
 */
export default function NavMarketing() {
  const pathname = usePathname();
  const reducir = useReducedMotion();
  const { activo } = useModulos();
  const activaRef = useRef<HTMLAnchorElement>(null);
  const actual = indiceRuta(pathname);

  useEffect(() => {
    activaRef.current?.scrollIntoView({ block: 'nearest', inline: 'center' });
  }, [pathname]);

  return (
    <nav
      aria-label="Secciones de marketing"
      style={{ viewTransitionName: 'nav-marketing' }}
      className="border-b border-zinc-200 px-4 sm:px-6 lg:px-8 print:hidden dark:border-zinc-800"
    >
      <ul className="flex gap-1 overflow-x-auto pt-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {RUTAS_MARKETING.map((r, i) => {
          if (r.modulo && !activo(r.modulo)) return null;
          const sel = i === actual;
          return (
            <li key={r.href} className="shrink-0">
              <Link
                ref={sel ? activaRef : undefined}
                href={r.href}
                transitionTypes={tiposTransicion(pathname, r.href)}
                onClick={() => {
                  if (!sel) tocar();
                }}
                aria-current={sel ? 'page' : undefined}
                aria-label={r.label}
                className={`relative flex h-11 items-center px-3 text-sm font-semibold whitespace-nowrap transition-colors sm:px-4 ${
                  sel
                    ? 'text-zinc-900 dark:text-zinc-50'
                    : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                }`}
              >
                <span className="sm:hidden">{r.corto}</span>
                <span className="hidden sm:inline">{r.label}</span>
                {sel && (
                  <motion.span
                    layoutId="subenlace-marketing"
                    transition={reducir ? { duration: 0 } : { type: 'spring', bounce: 0.15, duration: 0.4 }}
                    className="btn-gradient absolute inset-x-2 -bottom-px h-0.5 rounded-full"
                  />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
