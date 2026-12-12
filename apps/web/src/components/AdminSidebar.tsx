'use client';

import { useState, type ReactElement } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useRol } from '@/lib/use-rol';
import { supabase } from '@/lib/supabase';
import {
  CLAVE_SONIDO_PEDIDOS,
  marcarTituloPedidos,
  sonidoPedidosActivo,
  useAlertasAdmin,
  type AlertasAdmin,
} from '@/lib/use-alertas-admin';
import { quitarPush } from '@/lib/push';
import { useModulos } from '@/lib/use-modulos';
import type { ModuloId } from '@/lib/modulos';
import ThemeToggle from '@/components/ThemeToggle';
import TituloBarraMovil from '@/components/TituloBarraMovil';
import GrupoNav from '@/components/marketing/GrupoNav';
import {
  RAIZ_MARKETING,
  RUTAS_MARKETING,
  type RutaMarketing,
} from '@/lib/marketing-rutas';
import {
  IconBlog,
  IconClientes,
  IconCocina,
  IconConfig,
  IconCostos,
  IconDifusiones,
  IconInventario,
  IconNomina,
  IconPanel,
  IconPedidos,
  IconPos,
  IconSeguimiento,
  IconUsuarios,
} from '@/components/admin-iconos';

const CLAVE_COLAPSADO = 'horebs-admin-sidebar-colapsado';

function IconVolver() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M9 21V12h6v9" />
      <path d="M3 10.5 12 3l9 7.5" />
    </svg>
  );
}

function IconSalir() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <path d="M16 17l5-5-5-5" />
      <path d="M21 12H9" />
    </svg>
  );
}

function IconMenu() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 6h18M3 12h18M3 18h18" />
    </svg>
  );
}

function IconCerrar() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

function IconChevron() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
}

function IconCampana() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.7 21a2 2 0 0 1-3.4 0" />
    </svg>
  );
}

function CampanaAlertas({ total }: { total: number }) {
  return (
    <Link
      href="/admin"
      aria-label={
        total > 0
          ? `${total} alertas pendientes — ver panel`
          : 'Sin alertas pendientes'
      }
      title={
        total > 0 ? `${total} alertas pendientes` : 'Sin alertas pendientes'
      }
      className="btn-press relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-zinc-300 text-zinc-700 transition-colors hover:border-accent-ink hover:text-accent-ink dark:border-zinc-700 dark:text-zinc-300"
    >
      <IconCampana />
      {total > 0 && (
        <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white">
          {total > 9 ? '9+' : total}
        </span>
      )}
    </Link>
  );
}

/**
 * Activa o silencia los sonidos del panel: los mensajes del chat, el pedido
 * nuevo de WhatsApp y el "tic" de los controles en teléfono (lib/retroalimentacion).
 */
function BotonSonidoPedidos() {
  const [activo, setActivo] = useState(sonidoPedidosActivo);

  function alternar() {
    const siguiente = !activo;
    setActivo(siguiente);
    try {
      localStorage.setItem(CLAVE_SONIDO_PEDIDOS, siguiente ? '1' : '0');
    } catch {
      // Sin localStorage la preferencia dura hasta recargar.
    }
  }

  return (
    <button
      type="button"
      onClick={alternar}
      aria-pressed={activo}
      aria-label="Sonidos del panel"
      title={
        activo
          ? 'Sonidos del panel: activados'
          : 'Sonidos del panel: silenciados'
      }
      className="btn-press flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-zinc-300 text-zinc-700 transition-colors hover:border-accent-ink hover:text-accent-ink dark:border-zinc-700 dark:text-zinc-300"
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M11 5 6 9H2v6h4l5 4V5Z" />
        {activo ? (
          <path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14" />
        ) : (
          <path d="m22 9-6 6M16 9l6 6" />
        )}
      </svg>
    </button>
  );
}

/** Toast "entró un pedido por WhatsApp", visible desde cualquier página del panel. */
function AvisoPedidoNuevo({ aviso }: { aviso: AlertasAdmin['pedidoNuevo'] }) {
  const [descartadoEn, setDescartadoEn] = useState<number | null>(null);
  if (!aviso || aviso.en === descartadoEn) return null;

  function cerrar() {
    setDescartadoEn(aviso?.en ?? null);
    marcarTituloPedidos(0);
  }

  return (
    <div
      role="status"
      className="fixed right-4 bottom-4 z-50 flex max-w-sm items-center gap-3 rounded-2xl border border-emerald-600/30 bg-white p-4 shadow-xl dark:bg-zinc-900"
    >
      <span aria-hidden="true" className="text-2xl">
        🛒
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-zinc-900 dark:text-zinc-50">
          {aviso.cantidad > 1
            ? `Entraron ${aviso.cantidad} pedidos por WhatsApp`
            : 'Entró un pedido por WhatsApp'}
        </p>
        <Link
          href="/admin/pedidos"
          onClick={cerrar}
          className="text-sm font-semibold text-emerald-700 underline-offset-2 hover:underline dark:text-emerald-300"
        >
          Ver pedidos
        </Link>
      </div>
      <button
        type="button"
        onClick={cerrar}
        aria-label="Cerrar aviso"
        className="btn-press flex h-8 w-8 items-center justify-center rounded-full text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
      >
        ✕
      </button>
    </div>
  );
}

type NavItem = {
  href: string;
  label: string;
  icon: () => ReactElement;
  exacto?: boolean;
  badgeKey?: Exclude<keyof AlertasAdmin, 'pedidoNuevo'>;
  /** Si el módulo se apaga en Configuración, el ítem desaparece del menú. */
  modulo?: ModuloId;
  /** Otras rutas que también lo dejan activo (varias pantallas, un solo ítem). */
  tambien?: string[];
  /** A dónde lleva si su módulo está apagado pero todavía tiene pantallas útiles. */
  sinModulo?: string;
  /** Subenlaces: el ítem pasa a ser un grupo desplegable. */
  hijos?: RutaMarketing[];
};

const NAV_GENERAL: NavItem[] = [
  { href: '/admin', label: 'Panel', icon: IconPanel, exacto: true },
  { href: '/admin/pos', label: 'Punto de venta', icon: IconPos, modulo: 'pos', exacto: true },
  { href: '/admin/pos/caja', label: 'Caja y cierre', icon: IconPos, modulo: 'pos' },
  {
    href: '/admin/pedidos',
    label: 'Pedidos',
    icon: IconPedidos,
    badgeKey: 'pedidosActivos',
    modulo: 'pedidos',
  },
  { href: '/admin/mesas', label: 'Mesas', icon: IconPos, modulo: 'pos' },
  {
    href: '/admin/domicilios',
    label: 'Domicilios',
    icon: IconPedidos,
    modulo: 'pedidos',
  },
  { href: '/admin/cocina', label: 'Cocina', icon: IconCocina },
  { href: '/admin/catalogo', label: 'Catálogo', icon: IconInventario },
  {
    href: '/admin/clientes',
    label: 'Clientes',
    icon: IconClientes,
    modulo: 'clientes',
  },
  {
    href: '/admin/inventario',
    label: 'Inventario',
    icon: IconInventario,
    badgeKey: 'stockBajo',
    modulo: 'inventario',
  },
  {
    href: '/admin/nomina',
    label: 'Nómina',
    icon: IconNomina,
    modulo: 'nomina',
  },
  {
    // Chats del bot, reseñas de Google y comentarios de Instagram: una sola
    // entrada; las tres pantallas se cambian desde su propio encabezado.
    href: '/admin/seguimiento',
    label: 'Comunidad',
    icon: IconSeguimiento,
    badgeKey: 'comunidad',
    tambien: ['/admin/resenas', '/admin/comentarios'],
    sinModulo: '/admin/resenas',
  },
];

const NAV_ADMIN: NavItem[] = [
  {
    href: RAIZ_MARKETING,
    label: 'Marketing',
    icon: IconDifusiones,
    hijos: RUTAS_MARKETING,
  },
  { href: '/admin/costos', label: 'Costos y margen', icon: IconCostos },
  { href: '/admin/usuarios', label: 'Usuarios', icon: IconUsuarios },
  { href: '/admin/blog', label: 'Blog', icon: IconBlog, modulo: 'blog' },
  { href: '/admin/configuracion', label: 'Configuración', icon: IconConfig },
];

/** Nombre de la sección abierta, para la barra de teléfono. */
function tituloSeccion(pathname: string): string {
  const coincidencias = [...NAV_GENERAL, ...NAV_ADMIN].filter((item) =>
    [item.href, ...(item.tambien ?? [])].some((h) =>
      item.exacto ? pathname === h : pathname === h || pathname.startsWith(`${h}/`),
    ),
  );
  // La ruta más larga gana: /admin/clientes/123 es "Clientes", no "Panel".
  const mejor = coincidencias.sort((a, b) => b.href.length - a.href.length)[0];
  return mejor?.label ?? 'Panel';
}

function NavLink({
  item,
  activo,
  colapsado,
  badge,
  onClick,
}: {
  item: NavItem;
  activo: boolean;
  colapsado: boolean;
  badge?: number;
  onClick: () => void;
}) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onClick}
      title={colapsado ? item.label : undefined}
      aria-label={item.label}
      className={`relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200 hover:-translate-y-0.5 hover:translate-x-1 ${
        colapsado ? 'justify-center' : ''
      } ${
        activo
          ? 'bg-[color:var(--pos-primario)] text-white shadow-sm'
          : 'text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900'
      }`}
    >
      <span className="relative shrink-0">
        <Icon />
        {!!badge && colapsado && (
          <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-brand-orange text-[10px] font-bold text-white">
            {badge > 9 ? '9+' : badge}
          </span>
        )}
      </span>
      {!colapsado && <span className="truncate">{item.label}</span>}
      {!!badge && !colapsado && (
        <span
          className={`ml-auto flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1 text-xs font-bold ${
            activo ? 'bg-white/25 text-white' : 'bg-brand-orange text-white'
          }`}
        >
          {badge > 99 ? '99+' : badge}
        </span>
      )}
    </Link>
  );
}

function SidebarContenido({
  pathname,
  rol,
  email,
  alertas,
  colapsado = false,
  onNavigate,
  onCerrarSesion,
}: {
  pathname: string;
  rol: string | null;
  email: string | null;
  alertas: AlertasAdmin;
  colapsado?: boolean;
  onNavigate: () => void;
  onCerrarSesion: () => void;
}) {
  const { activo: moduloActivo } = useModulos();
  const visible = (item: NavItem) =>
    !item.modulo || moduloActivo(item.modulo);
  const destino = (item: NavItem) =>
    item.sinModulo && !moduloActivo('seguimiento') ? { ...item, href: item.sinModulo } : item;

  function esActivo(item: NavItem) {
    return [item.href, ...(item.tambien ?? [])].some((h) =>
      item.exacto ? pathname === h : pathname === h || pathname.startsWith(`${h}/`),
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div
        className={`flex items-center gap-2 px-2 ${
          colapsado ? 'flex-col justify-center gap-4 px-0 pt-2' : 'justify-between'
        }`}
      >
        <Link
          href="/admin"
          className="shrink-0"
          aria-label="Pizzería Horebs — Panel de gestión"
        >
          <Image
            src="/logo-horebs.png"
            alt="Pizzería Horebs"
            width={40}
            height={40}
            className={`object-contain ${colapsado ? 'h-10 w-10' : 'h-9 w-9'}`}
            priority
          />
        </Link>
        <div
          className={`flex shrink-0 items-center gap-1.5 ${colapsado ? 'flex-col' : ''}`}
        >
          <CampanaAlertas
            total={
              alertas.pedidosActivos +
              alertas.stockBajo +
              alertas.whatsappEsperando
            }
          />
          <BotonSonidoPedidos />
          <ThemeToggle />
        </div>
      </div>

      <nav className="mt-6 flex-1 space-y-6 overflow-y-auto overflow-x-hidden px-1">
        <div>
          {!colapsado && (
            <p className="px-3 text-xs font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
              General
            </p>
          )}
          <div className={`space-y-1 ${colapsado ? '' : 'mt-2'}`}>
            {NAV_GENERAL.filter(visible).map(destino).map((item) => (
              <NavLink
                key={item.href}
                item={item}
                activo={esActivo(item)}
                colapsado={colapsado}
                badge={item.badgeKey ? alertas[item.badgeKey] : undefined}
                onClick={onNavigate}
              />
            ))}
          </div>
        </div>

        {rol === 'admin' && (
          <div>
            {!colapsado && (
              <p className="px-3 text-xs font-semibold tracking-wide text-zinc-400 uppercase dark:text-zinc-500">
                Administración
              </p>
            )}
            <div className={`space-y-1 ${colapsado ? '' : 'mt-2'}`}>
              {NAV_ADMIN.filter(visible).map((item) =>
                item.hijos && !colapsado ? (
                  <GrupoNav
                    key={item.href}
                    label={item.label}
                    icono={<item.icon />}
                    rutas={item.hijos.filter(
                      (r) => !r.modulo || moduloActivo(r.modulo),
                    )}
                    pathname={pathname}
                    onNavigate={onNavigate}
                  />
                ) : (
                  <NavLink
                    key={item.href}
                    item={item}
                    activo={esActivo(item)}
                    colapsado={colapsado}
                    badge={item.badgeKey ? alertas[item.badgeKey] : undefined}
                    onClick={onNavigate}
                  />
                ),
              )}
            </div>
          </div>
        )}
      </nav>

      <div className="mt-4 space-y-1 border-t border-zinc-200 pt-4 dark:border-zinc-800">
        <div
          className={`flex items-center gap-2 px-3 py-1.5 ${colapsado ? 'justify-center px-0' : ''}`}
          title={colapsado ? (email ?? undefined) : undefined}
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-orange/15 text-xs font-semibold text-accent-ink">
            {(email ?? '?').charAt(0).toUpperCase()}
          </span>
          {!colapsado && (
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-50">
                {email}
              </p>
              <p className="text-xs text-zinc-500 capitalize dark:text-zinc-400">
                {rol}
              </p>
            </div>
          )}
        </div>
        <Link
          href="/"
          title={colapsado ? 'Volver al sitio' : undefined}
          aria-label="Volver al sitio"
          className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-zinc-600 transition-colors hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-900 ${
            colapsado ? 'justify-center' : ''
          }`}
        >
          <IconVolver />
          {!colapsado && 'Volver al sitio'}
        </Link>
        <button
          type="button"
          onClick={onCerrarSesion}
          title={colapsado ? 'Cerrar sesión' : undefined}
          aria-label="Cerrar sesión"
          className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-zinc-600 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-zinc-400 dark:hover:bg-red-950/30 dark:hover:text-red-400 ${
            colapsado ? 'justify-center' : ''
          }`}
        >
          <IconSalir />
          {!colapsado && 'Cerrar sesión'}
        </button>
      </div>
    </div>
  );
}

export default function AdminSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { session, rol } = useRol();
  const alertas = useAlertasAdmin();
  const [abierto, setAbierto] = useState(false);
  const [confirmandoSalir, setConfirmandoSalir] = useState(false);
  // El sidebar solo se monta ya en cliente (RequireRol no pinta hijos hasta
  // resolver la sesión), así que leer localStorage al inicializar no desfasa
  // la hidratación ni obliga a un setState dentro de un efecto.
  const [colapsado, setColapsado] = useState(() => {
    try {
      return localStorage.getItem(CLAVE_COLAPSADO) === '1';
    } catch {
      return false;
    }
  });

  function alternarColapsado() {
    setColapsado((prev) => {
      const siguiente = !prev;
      localStorage.setItem(CLAVE_COLAPSADO, siguiente ? '1' : '0');
      return siguiente;
    });
  }

  async function cerrarSesion() {
    await quitarPush();
    await supabase.auth.signOut();
    router.push('/');
  }

  return (
    <>
      <AvisoPedidoNuevo aviso={alertas.pedidoNuevo} />
      <div className="sticky top-0 z-20 flex items-center justify-between border-b border-zinc-200 bg-white/90 px-4 py-3 backdrop-blur-md lg:hidden print:hidden! dark:border-zinc-800 dark:bg-black/90">
        <TituloBarraMovil key={pathname} titulo={tituloSeccion(pathname)} />
        <div className="flex items-center gap-1">
          <CampanaAlertas
            total={
              alertas.pedidosActivos +
              alertas.stockBajo +
              alertas.whatsappEsperando
            }
          />
          <BotonSonidoPedidos />
          <ThemeToggle />
          <button
            type="button"
            onClick={() => setAbierto(true)}
            aria-label="Abrir menú del panel"
            aria-expanded={abierto}
            className="btn-press flex h-9 w-9 items-center justify-center text-zinc-700 dark:text-zinc-300"
          >
            <IconMenu />
          </button>
        </div>
      </div>

      <aside
        // `dark` fija las variantes oscuras: el riel es oscuro en ambos temas.
        className={`dark riel relative hidden shrink-0 transition-[width] duration-200 print:hidden! lg:sticky lg:top-0 lg:block lg:h-screen ${
          colapsado ? 'w-[4.5rem]' : 'w-64'
        }`}
      >
        <button
          type="button"
          onClick={alternarColapsado}
          aria-label={colapsado ? 'Expandir panel' : 'Colapsar panel'}
          title={colapsado ? 'Expandir panel' : 'Colapsar panel'}
          className={`btn-press absolute -right-3 z-10 ${colapsado ? 'top-1/2 -translate-y-1/2' : 'top-6'} flex h-6 w-6 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-500 shadow-sm hover:text-accent-ink dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400`}
        >
          <span
            className={`transition-transform duration-200 ${colapsado ? '' : 'rotate-180'}`}
          >
            <IconChevron />
          </span>
        </button>
        <div className="flex h-full flex-col overflow-y-auto p-4">
          <SidebarContenido
            pathname={pathname}
            rol={rol}
            email={session?.user.email ?? null}
            alertas={alertas}
            colapsado={colapsado}
            onNavigate={() => {}}
            onCerrarSesion={() => setConfirmandoSalir(true)}
          />
        </div>
      </aside>

      {abierto && (
        <div className="fixed inset-0 z-30 lg:hidden">
          <div
            className="animate-fade-in absolute inset-0 bg-black/40"
            onClick={() => setAbierto(false)}
          />
          <div className="animate-fade-up absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-white p-4 shadow-xl dark:bg-zinc-950">
            <div className="mb-2 flex justify-end">
              <button
                type="button"
                onClick={() => setAbierto(false)}
                aria-label="Cerrar menú del panel"
                className="btn-press p-1 text-zinc-500 dark:text-zinc-400"
              >
                <IconCerrar />
              </button>
            </div>
            <SidebarContenido
              pathname={pathname}
              rol={rol}
              email={session?.user.email ?? null}
              alertas={alertas}
              onNavigate={() => setAbierto(false)}
              onCerrarSesion={() => setConfirmandoSalir(true)}
            />
          </div>
        </div>
      )}

      {confirmandoSalir && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div
            className="animate-fade-in absolute inset-0"
            onClick={() => setConfirmandoSalir(false)}
          />
          <div className="animate-fade-up relative w-full max-w-sm rounded-lg bg-white p-6 dark:bg-zinc-900">
            <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
              ¿Cerrar sesión?
            </h2>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              Vas a salir del panel de gestión. Vas a tener que volver a iniciar
              sesión para entrar de nuevo.
            </p>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmandoSalir(false)}
                className="flex-1 rounded-lg border border-zinc-300 py-2 text-sm font-semibold text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={cerrarSesion}
                className="flex-1 rounded-lg bg-red-600 py-2 text-sm font-semibold text-white transition hover:bg-red-700"
              >
                Cerrar sesión
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
