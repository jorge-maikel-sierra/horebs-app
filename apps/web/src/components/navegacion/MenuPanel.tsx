import Link from 'next/link';
import { GRUPOS_NAV, itemActivo, itemsVisibles, type ItemNav } from '@/lib/admin-navegacion';
import type { AlertasAdmin } from '@/lib/use-alertas-admin';
import { useModulos } from '@/lib/use-modulos';
import type { Rol } from '@/lib/use-rol';
import type { Permisos } from '@/lib/areas-panel';
import Globo from './Globo';
import IconoNav from './IconoNav';

function Enlace({
  item,
  activo,
  colapsado,
  aviso,
  onIr,
}: {
  item: ItemNav;
  activo: boolean;
  colapsado: boolean;
  aviso: number;
  onIr?: () => void;
}) {
  return (
    <Link
      href={item.href}
      onClick={onIr}
      title={colapsado ? item.label : undefined}
      aria-label={aviso > 0 ? `${item.label}, ${aviso} por atender` : item.label}
      aria-current={activo ? 'page' : undefined}
      className={`relative flex min-h-11 items-center gap-3 rounded-control px-3 text-apoyo transition-colors lg:min-h-10 ${
        colapsado ? 'justify-center' : ''
      } ${
        activo
          ? 'bg-acento-suave font-semibold text-acento-tinta'
          : 'text-tinta hover:bg-relleno'
      }`}
    >
      <IconoNav nombre={item.icono} />
      {!colapsado && <span className="truncate">{item.label}</span>}
      {colapsado ? (
        aviso > 0 && (
          <span
            aria-hidden="true"
            className={`absolute top-1.5 right-1.5 size-2.5 rounded-full ring-2 ring-superficie ${
              item.urgente ? 'bg-accion' : 'bg-linea-control'
            }`}
          />
        )
      ) : (
        <Globo n={aviso} urgente={item.urgente} className="ml-auto" />
      )}
    </Link>
  );
}

/** Todos los destinos del panel, por grupo. Lo usan la barra lateral y "Más" en el teléfono. */
export default function MenuPanel({
  pathname,
  rol,
  permisos = {},
  alertas,
  colapsado = false,
  onIr,
}: {
  pathname: string;
  rol: Rol | null;
  permisos?: Permisos;
  alertas: AlertasAdmin;
  colapsado?: boolean;
  onIr?: () => void;
}) {
  const { activo: moduloActivo } = useModulos();
  const actual = itemActivo(pathname);

  return (
    <nav aria-label="Panel" className="space-y-4">
      {GRUPOS_NAV.map((grupo) => {
        const items = itemsVisibles(grupo.items, rol, moduloActivo, permisos);
        if (items.length === 0) return null;
        return (
          <div key={grupo.titulo} role="group" aria-label={grupo.titulo}>
            {colapsado ? (
              <span aria-hidden="true" className="mx-3 mb-2 block h-px bg-linea" />
            ) : (
              <p aria-hidden="true" className="px-3 pb-1 text-nota text-tinta-2">
                {grupo.titulo}
              </p>
            )}
            <ul>
              {items.map((item) => (
                <li key={item.href}>
                  <Enlace
                    item={item}
                    activo={item.href === actual?.href}
                    colapsado={colapsado}
                    aviso={item.aviso ? alertas[item.aviso] : 0}
                    onIr={onIr}
                  />
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}
