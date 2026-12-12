'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { RUTAS_COMUNIDAD, canalDeRuta, siguientePendiente } from '@/lib/comunidad';
import { usePendientesComunidad } from '@/lib/use-pendientes-comunidad';

const ANILLO =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-ink)]';

/**
 * Las tres bandejas de comunidad como un solo lugar: cada pestaña dice
 * cuánto espera y, si lo de aquí está al día, el botón de la derecha lleva
 * a donde sí hay algo por hacer.
 */
export default function NavComunidad({ className = '' }: { className?: string }) {
  const pathname = usePathname();
  const { pendientes, disponibles, cargado } = usePendientesComunidad();
  const actual = canalDeRuta(pathname);
  const siguiente = siguientePendiente(actual, pendientes, disponibles);
  const total = disponibles.reduce((suma, id) => suma + pendientes[id], 0);

  return (
    <nav
      aria-label="Comunidad"
      className={`flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 print:hidden ${className}`}
    >
      <ul className="flex max-w-full gap-1 overflow-x-auto rounded-xl border border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {RUTAS_COMUNIDAD.filter((r) => disponibles.includes(r.id)).map((r) => {
          const sel = r.id === actual;
          const n = pendientes[r.id];
          return (
            <li key={r.id} className="shrink-0">
              <Link
                href={r.href}
                aria-current={sel ? 'page' : undefined}
                aria-label={n > 0 ? `${r.label}, ${n} ${r.pendiente}` : r.label}
                title={n > 0 ? `${n} ${r.pendiente}` : r.label}
                className={`flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-semibold whitespace-nowrap transition-colors ${ANILLO} ${
                  sel
                    ? 'bg-[color:var(--pos-lateral)] text-white'
                    : 'text-[color:var(--pos-secundario)] hover:bg-[color:var(--pos-suave)] hover:text-[color:var(--pos-texto)]'
                }`}
              >
                <span className="sm:hidden">{r.corto}</span>
                <span className="hidden sm:inline">{r.label}</span>
                {n > 0 && (
                  <span
                    className={`min-w-5 rounded-full px-1.5 text-center text-xs leading-5 font-bold tabular-nums ${
                      r.urgente
                        ? 'bg-[color:var(--pos-primario)] text-white'
                        : sel
                          ? 'bg-white/20 text-white'
                          : 'bg-[color:var(--pos-skeleton)] text-[color:var(--pos-texto)]'
                    }`}
                  >
                    {n > 99 ? '99+' : n}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>

      {cargado &&
        (siguiente ? (
          <Link
            href={siguiente.href}
            className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-sm font-semibold text-[color:var(--pos-primario)] hover:bg-[color:var(--pos-suave)] ${ANILLO}`}
          >
            <span>
              Sigue: {siguiente.corto}
              <span className="ml-1 tabular-nums">· {pendientes[siguiente.id]}</span>
            </span>
            <span aria-hidden="true">→</span>
          </Link>
        ) : total === 0 ? (
          <p className="inline-flex items-center gap-1.5 text-sm text-[color:var(--pos-secundario)]">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-emerald-500" />
            Todo al día
          </p>
        ) : null)}
    </nav>
  );
}
