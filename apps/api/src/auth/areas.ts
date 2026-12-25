/**
 * Áreas del panel a las que el admin le da o le quita acceso a una persona,
 * sin importar su rol. Es la lista que ve la pantalla de Usuarios.
 */
export const AREAS = [
  'pedidos',
  'cocina',
  'domicilios',
  'caja',
  'mesas',
  'mensajes',
  'clientes',
  'catalogo',
  'inventario',
  'nomina',
  'informes',
  'marketing',
  'blog',
] as const;
export type Area = (typeof AREAS)[number];

/**
 * Qué área protege cada controller. Sin entrada, la ruta solo depende del
 * rol (usuarios, configuración, perfil, módulos). `rutas.e2e-spec.ts`
 * comprueba que cada nombre exista: un controller renombrado no puede
 * quedarse sin su permiso sin que el test lo note.
 */
export const AREA_POR_CONTROLADOR: Readonly<Record<string, Area>> = {
  PedidosAdminController: 'pedidos',
  HistorialPedidosController: 'pedidos',
  CocinaAdminController: 'cocina',
  RepartosController: 'domicilios',
  ZonasDomicilioController: 'domicilios',
  CorreosDomiciliariosController: 'domicilios',
  VentasController: 'caja',
  TurnosController: 'caja',
  SalonController: 'mesas',
  MesasAdminController: 'mesas',
  SeguimientoAdminController: 'mensajes',
  EntregasChatController: 'mensajes',
  RespuestasRapidasController: 'mensajes',
  ComentariosAdminController: 'mensajes',
  ResenasAdminController: 'mensajes',
  CampanasMensajeriaController: 'mensajes',
  MensajeriaAdminController: 'mensajes',
  ClientesController: 'clientes',
  PuntosController: 'clientes',
  PuntosPublicoController: 'clientes',
  ReactivacionAdminController: 'clientes',
  ProductosAdminController: 'catalogo',
  ComboAdminController: 'catalogo',
  InsumosController: 'inventario',
  RecetasController: 'inventario',
  ComprasController: 'inventario',
  MovimientosController: 'inventario',
  ReportesController: 'inventario',
  NominaController: 'nomina',
  EmpleadosController: 'nomina',
  InformesController: 'informes',
  FinanzasController: 'informes',
  MarketingAdminController: 'marketing',
  AnunciosAdminController: 'marketing',
  AudienciasAdminController: 'marketing',
  GoogleAdsAdminController: 'marketing',
  BlogAdminController: 'blog',
};

export function areaDelControlador(nombre: string): Area | undefined {
  // eslint-disable-next-line security/detect-object-injection -- nombre es el de la clase, no una entrada del cliente
  return AREA_POR_CONTROLADOR[nombre];
}
