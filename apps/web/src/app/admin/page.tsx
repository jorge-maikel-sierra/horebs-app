'use client';

import { useState } from 'react';
import { IconInventario, IconPedidos, IconSeguimiento } from '@/components/admin-iconos';
import CargandoSkeleton from '@/components/CargandoSkeleton';
import { LISTA, PAGINA } from '@/components/formulario/estilos';
import GraficoColumnas from '@/components/informes/GraficoColumnas';
import EncabezadoPanel from '@/components/panel/EncabezadoPanel';
import PanelCaja from '@/components/panel/PanelCaja';
import PanelNomina, { type FilaTableroNomina } from '@/components/panel/PanelNomina';
import SeccionHoy, { type InformeResumen } from '@/components/panel/SeccionHoy';
import SeccionPanel from '@/components/panel/SeccionPanel';
import TarjetaAtencion from '@/components/panel/TarjetaAtencion';
import { formatPrecio, type UnidadMedida } from '@/lib/formato';
import { etiquetaCorta, etiquetaLarga, formatoEjePesos } from '@/lib/informes-rango';
import type { ModuloId } from '@/lib/modulos';
import { hoyBogota, sumarDias } from '@/lib/semana';
import { useCarga } from '@/lib/use-carga';
import { useModulos } from '@/lib/use-modulos';
import { useRol } from '@/lib/use-rol';

// ---- Tipos (subconjuntos de los DTOs reales del backend) ----

type TurnoActualDto = {
  turno: {
    id: string;
    abierto_en: string;
    estado: 'abierto' | 'cerrado';
  } | null;
  resumen: {
    total_efectivo: number;
    total_transferencia: number;
    total_tarjeta: number;
    total_ventas: number;
    cantidad_ventas: number;
  } | null;
};

type PedidoActivo = { id: string; estado: string };
type InsumoBajo = {
  id: string;
  nombre: string;
  unidad_medida: UnidadMedida;
  stock_actual_g: number;
  stock_minimo_g: number;
};
type ConversacionBot = { id: string; estado: 'bot' | 'derivado' };

const ESTADO_PEDIDO_LABEL: Record<string, string> = {
  pendiente: 'por confirmar',
  confirmado: 'en espera',
  en_preparacion: 'en cocina',
  en_camino: 'en camino',
};

export default function AdminPage() {
  const { rol } = useRol();
  const { cargando: cargandoModulos, activo } = useModulos();
  const esAdmin = rol === 'admin';
  const [hoy] = useState(hoyBogota);
  const ver = (id: ModuloId) => !cargandoModulos && activo(id);

  const verInformes = esAdmin && ver('informes');
  const verNomina = esAdmin && ver('nomina');
  const verCaja = ver('pos');

  // Un módulo apagado (o un rol sin permiso) pasa `null` y no consulta nada.
  const turno = useCarga<TurnoActualDto>(verCaja ? '/turnos/actual' : null);
  const pedidos = useCarga<PedidoActivo[]>(
    ver('pedidos') ? '/admin/pedidos' : null,
  );
  const insumos = useCarga<InsumoBajo[]>(
    ver('inventario') ? '/inventario/insumos?stockBajo=true' : null,
  );
  const conversaciones = useCarga<ConversacionBot[]>(
    ver('seguimiento') ? '/admin/seguimiento/conversaciones' : null,
  );
  const ventasHoy = useCarga<InformeResumen>(
    verInformes ? `/informes?desde=${hoy}&hasta=${hoy}` : null,
  );
  const ventasAyer = useCarga<InformeResumen>(
    verInformes
      ? `/informes?desde=${sumarDias(hoy, -1)}&hasta=${sumarDias(hoy, -1)}`
      : null,
  );
  const ventas7 = useCarga<InformeResumen>(
    verInformes ? `/informes?desde=${sumarDias(hoy, -6)}&hasta=${hoy}` : null,
  );
  const nomina = useCarga<FilaTableroNomina[]>(verNomina ? '/nomina/tablero' : null);

  // ---- Atención requerida ----
  const activos = pedidos.datos?.filter(
    (p) => p.estado !== 'entregado' && p.estado !== 'cancelado',
  );
  const detallePedidos = pedidos.fallo
    ? 'No se pudo cargar'
    : activos && activos.length > 0
      ? Object.entries(
          activos.reduce<Record<string, number>>((acc, p) => {
            acc[p.estado] = (acc[p.estado] ?? 0) + 1;
            return acc;
          }, {}),
        )
          .map(([estado, n]) => `${n} ${ESTADO_PEDIDO_LABEL[estado] ?? estado}`)
          .join(' · ')
      : 'Sin pedidos activos';

  const bajos = insumos.datos;
  const detalleStock = insumos.fallo
    ? 'No se pudo cargar'
    : bajos && bajos.length > 0
      ? bajos
          .slice(0, 2)
          .map((i) => i.nombre)
          .join(', ') + (bajos.length > 2 ? ` +${bajos.length - 2} más` : '')
      : 'Todo en orden';

  const esperando = conversaciones.datos?.filter(
    (c) => c.estado === 'derivado',
  );
  const turnoAbierto = turno.datos?.turno ?? null;
  const resumenTurno = turno.datos?.resumen;
  const serie7 = ventas7.datos?.serie_diaria ?? [];
  const hayPendientes = ver('pedidos') || ver('inventario') || ver('seguimiento');

  return (
    <div className={PAGINA}>
      <EncabezadoPanel
        conCaja={verCaja}
        turnoAbierto={turno.cargando || turno.fallo ? null : turnoAbierto !== null}
      />

      {cargandoModulos ? (
        <CargandoSkeleton filas={4} />
      ) : (
        <div className="mt-5 grid grid-cols-1 items-start gap-4 lg:grid-cols-2 xl:grid-cols-3">
          {hayPendientes && (
            <section aria-labelledby="panel-atencion" className="lg:row-span-2 xl:row-span-1">
              <h2 id="panel-atencion" className="sr-only">
                Por atender
              </h2>
              <ul className={LISTA}>
                {ver('pedidos') && (
                  <TarjetaAtencion
                    icono={<IconPedidos tamano={22} />}
                    etiqueta="Pedidos activos"
                    valor={activos?.length ?? null}
                    detalle={detallePedidos}
                    href="/admin/pedidos"
                    urgente
                    cargando={pedidos.cargando}
                  />
                )}
                {ver('seguimiento') && (
                  <TarjetaAtencion
                    icono={<IconSeguimiento tamano={22} />}
                    etiqueta="Chats que esperan"
                    valor={esperando?.length ?? null}
                    detalle={
                      conversaciones.fallo
                        ? 'No se pudo cargar'
                        : esperando?.length
                          ? 'El bot los pasó a una persona'
                          : 'Nadie espera respuesta'
                    }
                    href="/admin/seguimiento"
                    urgente
                    cargando={conversaciones.cargando}
                  />
                )}
                {ver('inventario') && (
                  <TarjetaAtencion
                    icono={<IconInventario tamano={22} />}
                    etiqueta="Insumos por acabarse"
                    valor={bajos?.length ?? null}
                    detalle={detalleStock}
                    href="/admin/inventario"
                    cargando={insumos.cargando}
                  />
                )}
              </ul>
            </section>
          )}

          {verInformes && (
            <SeccionHoy
              cargando={ventasHoy.cargando}
              hoy={ventasHoy.datos}
              ayer={ventasAyer.datos}
              serie={serie7.map((d) => d.total)}
            />
          )}

          {verCaja && (
            <PanelCaja
              cargando={turno.cargando}
              fallo={turno.fallo}
              abiertoEn={turnoAbierto?.abierto_en ?? null}
              montos={{
                efectivo: resumenTurno?.total_efectivo ?? 0,
                transferencia: resumenTurno?.total_transferencia ?? 0,
                tarjeta: resumenTurno?.total_tarjeta ?? 0,
              }}
            />
          )}

          {verInformes && (
            <SeccionPanel
              titulo="Últimos 7 días"
              subtitulo={
                ventas7.datos
                  ? `${formatPrecio(ventas7.datos.resumen.ventas_brutas)} en ${ventas7.datos.resumen.pedidos} pedidos`
                  : undefined
              }
              enlace={{ href: '/admin/marketing/informes', texto: 'Informes' }}
              className={verNomina ? 'lg:col-span-2' : 'lg:col-span-2 xl:col-span-3'}
            >
              {ventas7.cargando ? (
                <CargandoSkeleton filas={3} />
              ) : !ventas7.datos ? (
                <p role="alert" className="text-apoyo text-peligro">
                  No se pudieron cargar las ventas de la semana.
                </p>
              ) : (
                <GraficoColumnas
                  tono="naranja"
                  nombreValor="Ventas"
                  nombreDetalle="Pedidos"
                  puntos={serie7.map((d) => ({
                    clave: d.fecha,
                    etiqueta: etiquetaCorta(d.fecha),
                    etiquetaLarga: etiquetaLarga(d.fecha),
                    valor: d.total,
                    detalle: `${d.pedidos} pedido${d.pedidos === 1 ? '' : 's'}`,
                    valorDetalle: String(d.pedidos),
                  }))}
                  formatoValor={formatPrecio}
                  formatoEje={formatoEjePesos}
                />
              )}
            </SeccionPanel>
          )}

          {verNomina && (
            <PanelNomina cargando={nomina.cargando} fallo={nomina.fallo} filas={nomina.datos} />
          )}
        </div>
      )}
    </div>
  );
}
