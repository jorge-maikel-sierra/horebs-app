/** Mismas claves que `AREAS` en apps/api/src/auth/areas.ts. */
export const AREAS_PANEL = [
  { id: 'pedidos', etiqueta: 'Pedidos', detalle: 'Ver y editar pedidos, asignar domiciliario.' },
  { id: 'cocina', etiqueta: 'Cocina', detalle: 'Cola de la cocina y marcar "al horno" y "listo".' },
  { id: 'domicilios', etiqueta: 'Domicilios', detalle: 'Domicilios, zonas y sus entregas.' },
  { id: 'caja', etiqueta: 'Caja y punto de venta', detalle: 'Vender, cobrar, abrir y cerrar turno.' },
  { id: 'mesas', etiqueta: 'Mesas', detalle: 'Tomar pedidos de las mesas.' },
  { id: 'mensajes', etiqueta: 'Mensajes y reseñas', detalle: 'Chats del bot, reseñas y comentarios.' },
  { id: 'clientes', etiqueta: 'Clientes', detalle: 'Ficha, historial y puntos de los clientes.' },
  { id: 'catalogo', etiqueta: 'Catálogo', detalle: 'Productos, precios y combos.' },
  { id: 'inventario', etiqueta: 'Inventario', detalle: 'Insumos, compras, recetas y movimientos.' },
  { id: 'nomina', etiqueta: 'Nómina', detalle: 'Asistencia y pagos del personal.' },
  { id: 'informes', etiqueta: 'Informes y finanzas', detalle: 'Ventas, utilidades y rentabilidad.' },
  { id: 'marketing', etiqueta: 'Marketing', detalle: 'Anuncios, audiencias y campañas.' },
  { id: 'blog', etiqueta: 'Blog', detalle: 'Publicar y moderar el blog.' },
] as const;

export type AreaId = (typeof AREAS_PANEL)[number]['id'];

/** Ajustes del admin para una persona: true = se le dio, false = se le quitó. */
export type Permisos = Partial<Record<AreaId, boolean>>;
