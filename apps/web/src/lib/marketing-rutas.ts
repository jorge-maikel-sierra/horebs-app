import type { ModuloId } from '@/lib/modulos';

export type RutaMarketing = {
  href: string;
  label: string;
  corto: string;
  exacto?: boolean;
  modulo?: ModuloId;
};

export const RAIZ_MARKETING = '/admin/marketing';

/** El orden define el sentido de la transición entre subenlaces. */
export const RUTAS_MARKETING: RutaMarketing[] = [
  { href: RAIZ_MARKETING, label: 'Resumen general', corto: 'Resumen', exacto: true },
  { href: `${RAIZ_MARKETING}/informes`, label: 'Informes de ventas', corto: 'Ventas', modulo: 'informes' },
  { href: `${RAIZ_MARKETING}/meta`, label: 'Facebook e Instagram', corto: 'Meta' },
  { href: `${RAIZ_MARKETING}/google`, label: 'Google Ads', corto: 'Google' },
  { href: `${RAIZ_MARKETING}/campanas`, label: 'Campañas propias', corto: 'Campañas' },
];

export function indiceRuta(pathname: string): number {
  return RUTAS_MARKETING.findIndex((r) =>
    r.exacto ? pathname === r.href : pathname === r.href || pathname.startsWith(`${r.href}/`),
  );
}

/** Tipo de transición de `desde` a `hacia`; fuera de Marketing no hay dirección. */
export function tiposTransicion(desde: string, hacia: string): string[] | undefined {
  const a = indiceRuta(desde);
  const b = indiceRuta(hacia);
  if (a === -1 || b === -1 || a === b) return undefined;
  return [b > a ? 'mk-adelante' : 'mk-atras'];
}
