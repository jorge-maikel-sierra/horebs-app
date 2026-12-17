import type { ReactElement } from 'react';
import {
  IconAnuncios,
  IconBlog,
  IconCaja,
  IconCatalogo,
  IconClientes,
  IconCocina,
  IconConfig,
  IconDomicilios,
  IconInformes,
  IconInventario,
  IconMesas,
  IconNomina,
  IconPanel,
  IconPedidos,
  IconPos,
  IconSeguimiento,
  IconUsuarios,
  type PropsIcono,
} from '@/components/admin-iconos';
import type { IconoNav as Nombre } from '@/lib/admin-navegacion';

/** Un dibujo por destino: dos ítems nunca comparten icono. */
const ICONOS: Record<Nombre, (p: PropsIcono) => ReactElement> = {
  inicio: IconPanel,
  pos: IconPos,
  pedidos: IconPedidos,
  cocina: IconCocina,
  domicilios: IconDomicilios,
  mesas: IconMesas,
  caja: IconCaja,
  mensajes: IconSeguimiento,
  clientes: IconClientes,
  catalogo: IconCatalogo,
  inventario: IconInventario,
  nomina: IconNomina,
  informes: IconInformes,
  marketing: IconAnuncios,
  blog: IconBlog,
  usuarios: IconUsuarios,
  configuracion: IconConfig,
};

export default function IconoNav({ nombre, tamano = 20 }: { nombre: Nombre; tamano?: number }) {
  const Icono = ICONOS[nombre];
  return <Icono tamano={tamano} />;
}
