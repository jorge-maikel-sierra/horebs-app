'use client';

import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useRol } from '@/lib/use-rol';
import { useModulos } from '@/lib/use-modulos';
import type { TurnoDto } from '@/lib/pos/turno';

type Enlace = { href: string; etiqueta: string; icono: string };

// Solo módulos que existen hoy en la app: nada de botones decorativos.
const OPERACION: Enlace[] = [
  { href: '/admin/pos/estacion', etiqueta: 'Punto de venta', icono: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z' },
  { href: '/admin/pos/estacion/pedidos', etiqueta: 'Pedidos', icono: 'M6 3h12v18H6zM9 8h6M9 12h6M9 16h4' },
  { href: '/admin/pos/estacion/cocina', etiqueta: 'Cocina', icono: 'M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 2-3 5-3 8h3v10' },
  { href: '/admin/pos/estacion/caja', etiqueta: 'Caja y cierre', icono: 'M3 6h18v12H3zM3 10h18M7 15h3' },
];
const GESTION: Enlace[] = [
  { href: '/admin/pos/estacion/inventario', etiqueta: 'Inventario', icono: 'M21 8 12 3 3 8v8l9 5 9-5zM3 8l9 5 9-5M12 13v8' },
  { href: '/admin/pos/estacion/clientes', etiqueta: 'Clientes', icono: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0' },
  { href: '/admin/pos/estacion/panel', etiqueta: 'Panel e informes', icono: 'M5 21V10M12 21V4M19 21v-7' },
  { href: '/admin/pos/estacion/configuracion', etiqueta: 'Configuración', icono: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12h2M3 12h2M12 3v2M12 19v2' },
];

function Icono({ d }: { d: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

function ItemNav({ e, activo, colapsado }: { e: Enlace; activo: boolean; colapsado: boolean }) {
  return (
    <Link
      href={e.href}
      title={e.etiqueta}
      aria-current={activo ? 'page' : undefined}
      className={`relative flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--pos-acento)] ${
        activo ? 'bg-[color:var(--pos-primario)] text-white' : 'text-white/80 hover:bg-white/10 hover:text-white'
      } ${colapsado ? 'justify-center px-0' : ''}`}
    >
      {activo && <span className="absolute inset-y-2 left-0 w-1 rounded-r bg-[color:var(--pos-acento)]" />}
      <Icono d={e.icono} />
      <span className={colapsado ? 'sr-only' : ''}>{e.etiqueta}</span>
    </Link>
  );
}

function formatoHora(): string {
  return new Intl.DateTimeFormat('es-CO', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: 'America/Bogota' }).format(new Date());
}

function Hora() {
  const [hora, setHora] = useState(() => formatoHora());
  useEffect(() => {
    const t = setInterval(() => setHora(formatoHora()), 30_000);
    return () => clearInterval(t);
  }, []);
  return <span className="tabular-nums text-[color:var(--pos-secundario)]">{hora}</span>;
}

function suscribirConexion(cb: () => void) {
  window.addEventListener('online', cb);
  window.addEventListener('offline', cb);
  return () => {
    window.removeEventListener('online', cb);
    window.removeEventListener('offline', cb);
  };
}

function useConexion(): boolean {
  return useSyncExternalStore(suscribirConexion, () => navigator.onLine, () => true);
}

export default function EstacionShell({
  titulo,
  turno,
  children,
}: {
  titulo: string;
  turno: TurnoDto | null;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const { session, rol } = useRol();
  const { activo: moduloActivo } = useModulos();
  const enLinea = useConexion();
  const [colapsado, setColapsado] = useState(false);
  const visibles = (l: Enlace[]) => l.filter((e) => e.href !== '/admin/pos/estacion/inventario' || moduloActivo("inventario"));

  const correo = session?.user.email ?? '';
  const inicial = (correo[0] ?? 'H').toUpperCase();

  return (
    // Cubre el sidebar naranja del panel: el POS es una estación de trabajo a pantalla completa.
    <div className="fixed inset-0 z-40 flex bg-[color:var(--pos-fondo)] text-[color:var(--pos-texto)]">
      <nav
        aria-label="Navegación del punto de venta"
        className={`hidden shrink-0 flex-col bg-[color:var(--pos-lateral)] py-4 transition-[width] md:flex ${colapsado ? 'w-[68px] px-2' : 'w-[212px] px-3'}`}
      >
        <div className={`mb-5 flex items-center gap-2 ${colapsado ? 'justify-center' : 'px-2'}`}>
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[color:var(--pos-acento)] font-serif text-lg font-black text-[color:var(--pos-lateral)]">H</span>
          {!colapsado && (
            <div className="leading-tight">
              <p className="font-serif text-lg font-black tracking-wide text-white">HOREBS</p>
              <p className="text-[10px] font-semibold tracking-[0.2em] text-[color:var(--pos-acento)]">PIZZERÍA · POS</p>
            </div>
          )}
        </div>
        <div className="flex-1 space-y-5 overflow-y-auto">
          <div>
            {!colapsado && <p className="mb-1 px-3 text-[11px] font-bold tracking-widest text-white/50">OPERACIÓN</p>}
            <ul className="space-y-1">
              {OPERACION.map((e) => (
                <li key={e.href}><ItemNav e={e} colapsado={colapsado} activo={e.href === '/admin/pos/estacion' ? pathname === e.href : pathname.startsWith(e.href)} /></li>
              ))}
            </ul>
          </div>
          <div>
            {!colapsado && <p className="mb-1 px-3 text-[11px] font-bold tracking-widest text-white/50">GESTIÓN</p>}
            <ul className="space-y-1">
              {visibles(GESTION).map((e) => (
                <li key={e.href}><ItemNav e={e} colapsado={colapsado} activo={pathname.startsWith(e.href)} /></li>
              ))}
            </ul>
          </div>
        </div>
        <div className="mt-3 space-y-2 border-t border-white/10 pt-3">
          <button
            type="button"
            onClick={() => setColapsado((v) => !v)}
            className="flex min-h-11 w-full items-center justify-center rounded-lg text-xs font-semibold text-white/70 hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-[color:var(--pos-acento)]"
            aria-pressed={colapsado}
          >
            {colapsado ? '»' : '« Contraer'}
          </button>
          {!colapsado && (
            <p className="px-2 text-[11px] leading-snug text-white/60">
              Riohacha · sede principal<br />Datos reales (producción)
            </p>
          )}
        </div>
      </nav>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[color:var(--pos-borde)] bg-[color:var(--pos-superficie)] px-4">
          <div className="flex min-w-0 items-center gap-3">
            <Link href="/admin" className="rounded-md px-2 py-1 text-xs font-semibold text-[color:var(--pos-primario)] hover:bg-[color:var(--pos-suave)] md:hidden">← Panel</Link>
            <h1 className="truncate text-base font-bold">{titulo}</h1>
            <span className="hidden text-sm text-[color:var(--pos-secundario)] sm:inline">/ Riohacha</span>
          </div>
          <div className="flex shrink-0 items-center gap-3 text-sm">
            {!enLinea && (
              <span role="status" className="rounded-full bg-[color:var(--pos-error-suave)] px-3 py-1 text-xs font-bold text-[color:var(--pos-error)]">Sin conexión</span>
            )}
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${turno ? 'bg-success-100 text-success-800' : 'bg-[color:var(--pos-aviso-suave)] text-[color:var(--pos-aviso)]'}`}
            >
              {turno ? '● Caja abierta' : '● Caja cerrada'}
            </span>
            <Hora />
            <div className="hidden items-center gap-2 sm:flex">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-[color:var(--pos-suave)] text-xs font-bold text-[color:var(--pos-primario)]">{inicial}</span>
              <div className="leading-tight">
                <p className="max-w-[140px] truncate text-xs font-bold">{correo || 'Usuario'}</p>
                <p className="text-[11px] text-[color:var(--pos-secundario)]">{rol === 'admin' ? 'Administrador' : 'Cajero'}{turno ? ' · turno activo' : ''}</p>
              </div>
            </div>
          </div>
        </header>
        <main className="relative min-h-0 flex-1"><div className="absolute inset-0 flex flex-col">{children}</div></main>
      </div>
    </div>
  );
}
