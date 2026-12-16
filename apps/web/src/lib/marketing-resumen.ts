// Cálculo puro del resumen de Marketing: cruza ventas, Meta, Google y las
// campañas propias. null significa "no se puede saber", nunca cero.
import type { Tablero } from '@/components/anuncios/anuncios.tipos';
import {
  estadoSincronizacion,
  type Alerta,
  type TableroAds,
} from '@/components/google-ads/google-ads.tipos';
import type { InformeDto } from '@/components/informes/informes.tipos';
import { diaBogota, type CampanaConResultado } from '@/lib/campanas-mensajeria';
import { hoyBogota } from '@/lib/informes-rango';
import { sumarDias } from '@/lib/semana';

export type Fuentes = {
  informe: InformeDto | null;
  anterior: InformeDto | null;
  meta: Tablero | null;
  google: TableroAds | null;
  /** Trae el período actual y el anterior; se separan por día de envío. */
  propias: CampanaConResultado[] | null;
};

export type Rango = { desde: string; hasta: string };

export function dividir(a: number | null, b: number | null): number | null {
  return a === null || b === null || b === 0 ? null : a / b;
}

const sumar = <T>(lista: T[], f: (x: T) => number) => lista.reduce((s, x) => s + f(x), 0);

export function propiasDelRango(campanas: CampanaConResultado[], r: Rango): CampanaConResultado[] {
  return campanas.filter((c) => {
    const dia = diaBogota(c.enviada_en);
    return dia >= r.desde && dia <= r.hasta;
  });
}

export type Totales = {
  inversion: number | null;
  porCanal: { meta: number | null; google: number | null; propias: number | null };
  ventas: number | null;
  retorno: number | null;
  pesoInversion: number | null;
  costoPorPedido: number | null;
  costoPorClienteNuevo: number | null;
};

function totales(
  informe: InformeDto | null,
  gasto: Totales['porCanal'],
): Totales {
  const { meta, google, propias } = gasto;
  // Si falta una fuente no se suma a medias: el retorno saldría inflado.
  const inversion = meta === null || google === null || propias === null ? null : meta + google + propias;
  const ventas = informe?.resumen.ventas_brutas ?? null;
  const porVenta = dividir(inversion, ventas);
  return {
    inversion,
    porCanal: gasto,
    ventas,
    retorno: dividir(ventas, inversion),
    pesoInversion: porVenta === null ? null : porVenta * 100,
    costoPorPedido: dividir(inversion, informe?.resumen.pedidos ?? null),
    costoPorClienteNuevo: dividir(inversion, informe?.clientes.nuevos ?? null),
  };
}

export function totalesDelPeriodo(f: Fuentes, actual: Rango, previo: Rango) {
  const costo = (r: Rango) =>
    f.propias ? sumar(propiasDelRango(f.propias, r), (c) => c.costo ?? 0) : null;
  return {
    actual: totales(f.informe, {
      meta: f.google?.negocio.gasto_meta ?? f.meta?.general.gasto_total ?? null,
      google: f.google?.negocio.gasto_google ?? null,
      propias: costo(actual),
    }),
    anterior: totales(f.anterior, {
      meta: f.google?.negocio_anterior.gasto_meta ?? null,
      google: f.google?.negocio_anterior.gasto_google ?? null,
      propias: costo(previo),
    }),
  };
}

export type CanalPagado = {
  clave: 'meta' | 'google' | 'propias';
  nombre: string;
  href: string;
  inversion: number;
  /** Impresiones, o destinatarios en las difusiones propias. */
  impresiones: number | null;
  clics: number | null;
  /** Conversaciones (Meta) o conversiones según Google. */
  contactos: number | null;
  nombreContactos: string;
  pedidos: number;
  ventas: number;
};

export function canales(f: Fuentes, actual: Rango): CanalPagado[] {
  const lista: CanalPagado[] = [];
  if (f.meta) {
    lista.push({
      clave: 'meta',
      nombre: 'Facebook e Instagram',
      href: '/admin/marketing/meta',
      inversion: f.meta.general.gasto_total,
      impresiones: sumar(f.meta.campanas, (c) => c.impresiones),
      clics: sumar(f.meta.anuncios, (a) => a.clics_enlace),
      contactos: sumar(f.meta.campanas, (c) => c.conversaciones),
      nombreContactos: 'Conversaciones',
      pedidos: sumar(f.meta.campanas, (c) => c.pedidos),
      ventas: sumar(f.meta.campanas, (c) => c.ventas),
    });
  }
  if (f.google) {
    lista.push({
      clave: 'google',
      nombre: 'Google Ads',
      href: '/admin/marketing/google',
      inversion: f.google.resumen.gasto,
      impresiones: f.google.resumen.impresiones,
      clics: f.google.resumen.clics,
      contactos: f.google.resumen.conversiones,
      nombreContactos: 'Conversiones Ads',
      pedidos: f.google.negocio.pedidos_google,
      ventas: f.google.negocio.ventas_google,
    });
  }
  if (f.propias) {
    const mias = propiasDelRango(f.propias, actual);
    lista.push({
      clave: 'propias',
      nombre: 'Campañas propias',
      href: '/admin/marketing/campanas',
      inversion: sumar(mias, (c) => c.costo ?? 0),
      impresiones: mias.some((c) => c.destinatarios !== null)
        ? sumar(mias, (c) => c.destinatarios ?? 0)
        : null,
      clics: null,
      contactos: null,
      nombreContactos: 'Respuestas',
      pedidos: sumar(mias, (c) => c.resultado.pedidos),
      ventas: sumar(mias, (c) => c.resultado.ventas),
    });
  }
  return lista;
}

export type CampanaUnificada = {
  clave: string;
  canal: 'Meta' | 'Google' | 'Propia';
  nombre: string;
  inversion: number;
  /** null: la fuente no atribuye pedidos campaña por campaña. */
  pedidos: number | null;
  ventas: number | null;
  costoPorPedido: number | null;
  retorno: number | null;
  nota: string;
};

export function campanasUnificadas(f: Fuentes, actual: Rango): CampanaUnificada[] {
  const fila = (
    base: Pick<CampanaUnificada, 'clave' | 'canal' | 'nombre' | 'inversion' | 'pedidos' | 'ventas' | 'nota'>,
  ): CampanaUnificada => ({
    ...base,
    costoPorPedido: base.inversion > 0 ? dividir(base.inversion, base.pedidos) : null,
    retorno: dividir(base.ventas, base.inversion),
  });
  const meta = (f.meta?.campanas ?? []).map((c) =>
    fila({
      clave: `meta-${c.campana_id}`,
      canal: 'Meta',
      nombre: c.nombre,
      inversion: c.gasto,
      pedidos: c.pedidos,
      ventas: c.ventas,
      nota: `${c.conversaciones} conversaciones`,
    }),
  );
  const google = (f.google?.campanas ?? []).map((c) =>
    fila({
      clave: `google-${c.campana_id}`,
      canal: 'Google',
      nombre: c.nombre,
      inversion: c.gasto,
      pedidos: null,
      ventas: null,
      nota: `${c.clics} clics · ${c.conversiones.toLocaleString('es-CO')} conversiones Ads`,
    }),
  );
  const propias = propiasDelRango(f.propias ?? [], actual).map((c) =>
    fila({
      clave: `propia-${c.id}`,
      canal: 'Propia',
      nombre: c.nombre,
      inversion: c.costo ?? 0,
      pedidos: c.resultado.pedidos,
      ventas: c.resultado.ventas,
      nota: c.destinatarios === null ? 'Sin dato de destinatarios' : `${c.destinatarios} destinatarios`,
    }),
  );
  return [...meta, ...google, ...propias];
}

export type Hallazgo = {
  clave: string;
  severidad: Alerta['severidad'];
  titulo: string;
  detalle: string;
  href: string;
  accion: string;
};

const ORDEN_SEVERIDAD: Alerta['severidad'][] = ['critica', 'alta', 'media', 'baja'];
const DIAS_META_VIEJO = 2;

function hallazgosDeDatos(f: Fuentes): Hallazgo[] {
  const lista: Hallazgo[] = [];
  const hastaMeta = f.meta?.gasto_hasta;
  if (f.meta && (!hastaMeta || hastaMeta < sumarDias(hoyBogota(), -DIAS_META_VIEJO))) {
    lista.push({
      clave: 'meta-sync',
      severidad: 'alta',
      titulo: hastaMeta ? 'El gasto de Meta está atrasado' : 'Meta sin gasto en este período',
      detalle: hastaMeta ? `Último día sincronizado: ${hastaMeta}.` : 'Sin gasto sincronizado el retorno sale inflado.',
      href: '/admin/marketing/meta',
      accion: 'Sincronizar',
    });
  }
  const sync = f.google ? estadoSincronizacion(f.google.sincronizacion.ultimo_envio) : 'al_dia';
  if (sync !== 'al_dia') {
    lista.push({
      clave: 'google-sync',
      severidad: 'alta',
      titulo: sync === 'sin_datos' ? 'Google Ads sin conectar' : 'Los datos de Google Ads están viejos',
      detalle: 'La inversión y el retorno del período pueden estar incompletos.',
      href: '/admin/marketing/google',
      accion: 'Revisar script',
    });
  }
  const sinPedidos = (f.meta?.campanas ?? []).filter((c) => c.gasto > 0 && c.pedidos === 0);
  if (sinPedidos.length > 0) {
    lista.push({
      clave: 'meta-sin-pedidos',
      severidad: 'media',
      titulo: `${sinPedidos.length} campaña(s) de Meta con gasto y sin pedidos atribuidos`,
      detalle: sinPedidos.map((c) => c.nombre).join(' · '),
      href: '/admin/marketing/meta?vista=campanas',
      accion: 'Ver campañas',
    });
  }
  return lista;
}

function hallazgosDeMedicion(f: Fuentes, resenasPendientes: number): Hallazgo[] {
  const lista: Hallazgo[] = [];
  const sinOrigen = f.informe?.por_origen.find((o) => o.clave === 'caja_sin_origen')?.pedidos ?? 0;
  if (sinOrigen > 0) {
    lista.push({
      clave: 'sin-origen',
      severidad: 'media',
      titulo: `${sinOrigen} pedido(s) de caja sin origen`,
      detalle: 'La caja debe preguntar por dónde llegó el cliente; sin eso la atribución queda corta.',
      href: '/admin/marketing/informes',
      accion: 'Ver origen',
    });
  }
  const cobertura = f.meta?.general.cobertura_costos ?? null;
  if (f.meta && (cobertura === null || cobertura < 100)) {
    lista.push({
      clave: 'costos',
      severidad: 'baja',
      titulo: 'Faltan costos de productos',
      detalle: cobertura === null ? 'Sin costos no hay utilidad ni margen: revisa los precios de insumos y las recetas.' : `Solo el ${cobertura}% de las ventas tiene costo: hay insumos sin precio o recetas incompletas.`,
      href: '/admin/inventario',
      accion: 'Revisar inventario',
    });
  }
  if (resenasPendientes > 0) {
    lista.push({
      clave: 'resenas',
      severidad: 'media',
      titulo: `${resenasPendientes} reseña(s) de Google esperan aprobación`,
      detalle: 'Las de 1 a 3 estrellas no se responden solas.',
      href: '/admin/resenas',
      accion: 'Responder',
    });
  }
  return lista;
}

export function hallazgos(f: Fuentes, resenasPendientes: number): Hallazgo[] {
  const google: Hallazgo[] = (f.google?.alertas ?? []).map((a, i) => ({
    clave: `google-${a.codigo}-${i}`,
    severidad: a.severidad,
    titulo: a.titulo,
    detalle: `${a.detalle} ${a.accion}`,
    href: '/admin/marketing/google',
    accion: 'Abrir Google Ads',
  }));
  return [...hallazgosDeDatos(f), ...google, ...hallazgosDeMedicion(f, resenasPendientes)].sort(
    (a, b) => ORDEN_SEVERIDAD.indexOf(a.severidad) - ORDEN_SEVERIDAD.indexOf(b.severidad),
  );
}
