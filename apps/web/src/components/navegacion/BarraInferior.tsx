import Link from 'next/link';
import { IconMas } from '@/components/admin-iconos';
import { itemActivo, itemsBarra } from '@/lib/admin-navegacion';
import type { AlertasAdmin } from '@/lib/use-alertas-admin';
import { useModulos } from '@/lib/use-modulos';
import type { Rol } from '@/lib/use-rol';
import type { Permisos } from '@/lib/areas-panel';
import Globo from './Globo';
import IconoNav from './IconoNav';

const PESTANA =
  'presionable relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-nota';

/** Pestañas del teléfono: lo que se usa durante el turno, al alcance del pulgar. */
export default function BarraInferior({
  pathname,
  rol,
  permisos = {},
  alertas,
  masAbierto,
  onMas,
}: {
  pathname: string;
  rol: Rol | null;
  permisos?: Permisos;
  alertas: AlertasAdmin;
  masAbierto: boolean;
  onMas: () => void;
}) {
  const { activo: moduloActivo } = useModulos();
  const items = itemsBarra(rol, moduloActivo, permisos);
  const actual = itemActivo(pathname);
  const enBarra = items.some((i) => i.href === actual?.href);

  return (
    <nav
      data-barra-inferior
      aria-label="Accesos del turno"
      className="fixed inset-x-0 bottom-0 z-30 flex h-(--barra-inferior) border-t border-linea bg-superficie pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden"
    >
      {items.map((item) => {
        const sel = item.href === actual?.href;
        const n = item.aviso ? alertas[item.aviso] : 0;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={sel ? 'page' : undefined}
            aria-label={n > 0 ? `${item.label}, ${n} por atender` : item.label}
            className={`${PESTANA} ${sel ? 'font-semibold text-acento-tinta' : 'text-tinta-2'}`}
          >
            <IconoNav nombre={item.icono} tamano={24} />
            <span className="max-w-full truncate">{item.corto ?? item.label}</span>
            <Globo n={n} urgente className="absolute top-1 left-1/2 ml-1.5" />
          </Link>
        );
      })}
      <button
        type="button"
        onClick={onMas}
        aria-haspopup="dialog"
        aria-expanded={masAbierto}
        className={`${PESTANA} ${!enBarra && actual ? 'font-semibold text-acento-tinta' : 'text-tinta-2'}`}
      >
        <IconMas tamano={24} />
        Más
      </button>
    </nav>
  );
}
