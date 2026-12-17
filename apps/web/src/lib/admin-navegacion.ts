import type { ModuloId } from '@/lib/modulos';
import type { AlertasAdmin } from '@/lib/use-alertas-admin';
import type { Rol } from '@/lib/use-rol';

export type IconoNav =
  | 'inicio'
  | 'pos'
  | 'pedidos'
  | 'cocina'
  | 'domicilios'
  | 'mesas'
  | 'caja'
  | 'mensajes'
  | 'clientes'
  | 'catalogo'
  | 'inventario'
  | 'nomina'
  | 'informes'
  | 'marketing'
  | 'blog'
  | 'usuarios'
  | 'configuracion';

export type ItemNav = {
  href: string;
  label: string;
  /** Nombre para la barra del teléfono, donde solo cabe una palabra. */
  corto?: string;
  icono: IconoNav;
  /** Solo se marca en su ruta exacta, no en las que cuelgan de ella. */
  exacto?: boolean;
  aviso?: Exclude<keyof AlertasAdmin, 'pedidoNuevo'>;
  /** true = alguien espera (rojo); sin esto el número solo informa. */
  urgente?: boolean;
  /** Si el módulo se apaga en Configuración, el ítem desaparece del menú. */
  modulo?: ModuloId;
  /** A dónde lleva si su módulo está apagado pero todavía tiene pantallas útiles. */
  sinModulo?: string;
  /** Otras rutas que también lo dejan activo (varias pantallas, un solo ítem). */
  tambien?: string[];
  soloAdmin?: boolean;
  /** true = también lo ve un mesero. Sin esto, ni el menú ni la ruta le abren. */
  mesero?: boolean;
};

export type GrupoNav = { titulo: string; items: ItemNav[] };

/**
 * El menú sigue el trabajo, no los módulos del código: arriba lo que se toca
 * durante el turno, luego la gente, luego el negocio y al final los ajustes.
 */
export const GRUPOS_NAV: GrupoNav[] = [
  {
    titulo: 'Turno',
    items: [
      { href: '/admin', label: 'Inicio', icono: 'inicio', exacto: true },
      {
        href: '/admin/pos',
        label: 'Punto de venta',
        corto: 'Vender',
        icono: 'pos',
        modulo: 'pos',
        exacto: true,
        tambien: ['/admin/pos/estacion', '/admin/pos/clasico'],
      },
      {
        href: '/admin/pedidos',
        label: 'Pedidos',
        icono: 'pedidos',
        aviso: 'pedidosActivos',
        urgente: true,
        modulo: 'pedidos',
        mesero: true,
      },
      { href: '/admin/cocina', label: 'Cocina', icono: 'cocina' },
      { href: '/admin/domicilios', label: 'Domicilios', icono: 'domicilios', modulo: 'pedidos' },
      { href: '/admin/mesas', label: 'Mesas', icono: 'mesas', modulo: 'pos', mesero: true },
      { href: '/admin/pos/caja', label: 'Caja y cierre', icono: 'caja', modulo: 'pos' },
    ],
  },
  {
    titulo: 'Clientes',
    items: [
      {
        // Chats del bot, reseñas de Google y comentarios de Instagram: una sola
        // entrada; las tres pantallas se cambian desde su propio encabezado.
        href: '/admin/seguimiento',
        label: 'Mensajes y reseñas',
        corto: 'Mensajes',
        icono: 'mensajes',
        aviso: 'comunidad',
        urgente: true,
        modulo: 'seguimiento',
        tambien: ['/admin/resenas', '/admin/comentarios'],
        sinModulo: '/admin/resenas',
      },
      { href: '/admin/clientes', label: 'Clientes', icono: 'clientes', modulo: 'clientes' },
    ],
  },
  {
    titulo: 'Negocio',
    items: [
      {
        href: '/admin/marketing/informes',
        label: 'Ventas e informes',
        icono: 'informes',
        modulo: 'informes',
        soloAdmin: true,
      },
      { href: '/admin/catalogo', label: 'Catálogo', icono: 'catalogo' },
      {
        href: '/admin/inventario',
        label: 'Inventario',
        icono: 'inventario',
        aviso: 'stockBajo',
        modulo: 'inventario',
      },
      { href: '/admin/nomina', label: 'Nómina', icono: 'nomina', modulo: 'nomina' },
      { href: '/admin/marketing', label: 'Marketing', icono: 'marketing', soloAdmin: true },
      { href: '/admin/blog', label: 'Blog', icono: 'blog', modulo: 'blog', soloAdmin: true },
    ],
  },
  {
    titulo: 'Ajustes',
    items: [
      { href: '/admin/usuarios', label: 'Usuarios', icono: 'usuarios', soloAdmin: true },
      { href: '/admin/configuracion', label: 'Configuración', icono: 'configuracion', soloAdmin: true },
    ],
  },
];

const TODOS = GRUPOS_NAV.flatMap((g) => g.items);

/** Lo del día a día, siempre al alcance del pulgar. El resto vive en "Más". */
const RUTAS_BARRA = ['/admin', '/admin/pedidos', '/admin/pos', '/admin/seguimiento'];
const RUTAS_BARRA_MESERO = ['/admin/mesas', '/admin/pedidos'];

/** A dónde llega cada quien al entrar al panel. */
export function inicioDe(rol: Rol | null): string {
  return rol === 'mesero' ? '/admin/mesas' : '/admin';
}

/**
 * Si el rol puede abrir la ruta escribiéndola a mano. Solo acomoda la
 * pantalla: lo que de verdad protege los datos es el @Roles del API.
 */
export function rutaPermitida(rol: Rol | null, pathname: string): boolean {
  if (rol !== 'mesero') return true;
  return TODOS.some(
    (i) => i.mesero && (pathname === i.href || pathname.startsWith(`${i.href}/`)),
  );
}

export function itemsVisibles(
  items: ItemNav[],
  rol: Rol | null,
  moduloActivo: (id: ModuloId) => boolean,
): ItemNav[] {
  return items.flatMap((item) => {
    if (item.soloAdmin && rol !== 'admin') return [];
    if (rol === 'mesero' && !item.mesero) return [];
    if (!item.modulo || moduloActivo(item.modulo)) return [item];
    return item.sinModulo ? [{ ...item, href: item.sinModulo }] : [];
  });
}

export function itemsBarra(
  rol: Rol | null,
  moduloActivo: (id: ModuloId) => boolean,
): ItemNav[] {
  const rutas = rol === 'mesero' ? RUTAS_BARRA_MESERO : RUTAS_BARRA;
  const barra = rutas.flatMap((href) => TODOS.filter((i) => i.href === href));
  return itemsVisibles(barra, rol, moduloActivo);
}

function largoCoincidencia(item: ItemNav, pathname: string): number {
  const propias = item.exacto
    ? pathname === item.href
    : pathname === item.href || pathname.startsWith(`${item.href}/`);
  const otras = (item.tambien ?? []).filter(
    (h) => pathname === h || pathname.startsWith(`${h}/`),
  );
  return Math.max(propias ? item.href.length : 0, ...otras.map((h) => h.length));
}

/** La ruta más larga gana: /admin/marketing/informes es "Ventas e informes", no "Marketing". */
export function itemActivo(pathname: string): ItemNav | null {
  const [mejor] = TODOS.map((item) => ({ item, largo: largoCoincidencia(item, pathname) })).sort(
    (a, b) => b.largo - a.largo,
  );
  return mejor && mejor.largo > 0 ? mejor.item : null;
}
