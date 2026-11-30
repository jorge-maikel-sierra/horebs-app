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
      className="px-4 pt-3 sm:px-6 lg:px-8 print:hidden"
    >
      <ul className="vidrio flex w-fit max-w-full gap-1 overflow-x-auto rounded-full p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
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
                className={`relative flex h-11 items-center rounded-full px-3.5 text-sm font-semibold whitespace-nowrap transition-colors sm:px-4 ${
                  sel
                    ? 'text-white dark:text-zinc-950'
                    : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
                }`}
              >
                {sel && (
                  <motion.span
                    layoutId="subenlace-marketing"
                    transition={reducir ? { duration: 0 } : { type: 'spring', bounce: 0.15, duration: 0.4 }}
                    className="absolute inset-0 rounded-full bg-zinc-950 dark:bg-zinc-100"
                  />
                )}
                <span className="relative sm:hidden">{r.corto}</span>
                <span className="relative hidden sm:inline">{r.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
