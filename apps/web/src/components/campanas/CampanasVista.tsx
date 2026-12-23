'use client';

import { BOTON_PRINCIPAL } from '@/components/formulario/estilos';
import { useState } from 'react';
import { useRecurso } from '@/components/anuncios/use-recurso';
import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';
import { formatPrecio } from '@/lib/formato';
import type { CampanaConResultado, CampanaMensajeria } from '@/lib/campanas-mensajeria';
import TiraMetricas from '@/components/marketing/TiraMetricas';
import { metricasPropias } from '@/lib/marketing-por-canal';
import { EsqueletoTarjetas } from '@/components/marketing/Esqueletos';
import FormularioCampana from './FormularioCampana';
import TarjetaCampana from './TarjetaCampana';
import TarjetaReactivacion from './TarjetaReactivacion';

type Resultados = { desde: string; campanas: CampanaConResultado[] };

/** null = cerrado; 'nueva' = crear; una campaña = editarla. */
type Edicion = null | 'nueva' | CampanaMensajeria;

function Resumen({ campanas }: { campanas: CampanaConResultado[] }) {
  const costo = campanas.reduce((s, c) => s + (c.costo ?? 0), 0);
  const ventas = campanas.reduce((s, c) => s + c.resultado.ventas, 0);
  const pedidos = campanas.reduce((s, c) => s + c.resultado.pedidos, 0);
  const datos = [
    { etiqueta: 'Campañas', valor: String(campanas.length) },
    { etiqueta: 'Pedidos atribuidos', valor: String(pedidos) },
    { etiqueta: 'Ventas', valor: formatPrecio(ventas) },
    { etiqueta: 'Invertido', valor: formatPrecio(costo) },
  ];
  return (
    <dl className="mt-5 grid grid-cols-2 gap-x-5 gap-y-5 rounded-tarjeta bg-superficie p-5 @2xl:grid-cols-4">
      {datos.map((d) => (
        <div key={d.etiqueta} className="min-w-0">
          <dt className="text-nota text-tinta-2">{d.etiqueta}</dt>
          <dd className="mt-1 text-titulo-hoja text-tinta tabular-nums">
            {d.valor}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Campañas propias (difusiones de WhatsApp Business, bot, Messenger,
 * Instagram): se registran aquí, la caja las elige al digitar el pedido y
 * cada tarjeta muestra lo que trajo frente a lo que costó.
 */
export default function CampanasVista() {
  const { datos, cargando, error, recargar } = useRecurso<Resultados>(
    '/admin/campanas-mensajeria/resultados',
    'No se pudieron cargar las campañas.',
  );
  const [edicion, setEdicion] = useState<Edicion>(null);
  const [ocupada, setOcupada] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  async function cambiarActiva(c: CampanaConResultado) {
    setOcupada(c.id);
    setAviso(null);
    try {
      const res = await adminFetch(`/admin/campanas-mensajeria/${c.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ activa: !c.activa }),
      });
      if (!res.ok) throw new Error(await leerErrorApi(res, 'No se pudo cambiar la campaña.'));
      recargar();
    } catch (err) {
      setAviso(err instanceof Error ? err.message : 'No se pudo cambiar la campaña.');
    } finally {
      setOcupada(null);
    }
  }

  return (
    <div className="@container p-4 sm:p-6 lg:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 data-titulo-pagina className="text-titulo-grande text-tinta">Campañas propias</h1>
          <p className="mt-1 max-w-2xl text-apoyo text-tinta-2">
            Lo que mandas por WhatsApp, Messenger e Instagram en los últimos 90 días. En la caja se elige la
            campaña al tomar el pedido.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEdicion('nueva')}
          className={BOTON_PRINCIPAL}
        >
          Nueva campaña
        </button>
      </div>

      {aviso && (
        <p role="alert" className="mt-4 rounded-control bg-peligro-suave px-4 py-3 text-apoyo text-peligro">
          {aviso}
        </p>
      )}

      {error && (
        <div role="alert" className="mt-6 rounded-control bg-peligro-suave px-4 py-3 text-apoyo text-peligro">
          {error}{' '}
          <button type="button" onClick={recargar} className="font-semibold underline">
            Reintentar
          </button>
        </div>
      )}

      {!datos && cargando && <EsqueletoTarjetas />}

      {datos && (
        <>
          <Resumen campanas={datos.campanas} />
          <TarjetaReactivacion />
          {datos.campanas.length > 0 && (
            <div className="mt-6">
              <TiraMetricas titulo="Rendimiento de las difusiones" metricas={metricasPropias(datos.campanas)} />
            </div>
          )}
          {datos.campanas.length === 0 ? (
            <p className="mt-8 rounded-tarjeta bg-superficie p-8 text-center text-apoyo text-tinta-2">
              Todavía no hay campañas. Registra la difusión del sábado antes de enviarla, así la caja la puede elegir.
            </p>
          ) : (
            <ul className="mt-5 grid gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3">
              {datos.campanas.map((c) => (
                <TarjetaCampana
                  key={c.id}
                  campana={c}
                  ocupada={ocupada === c.id}
                  onEditar={() => setEdicion(c)}
                  onCambiarActiva={() => void cambiarActiva(c)}
                />
              ))}
            </ul>
          )}
        </>
      )}

      {edicion && (
        <FormularioCampana
          campana={edicion === 'nueva' ? null : edicion}
          onCerrar={() => setEdicion(null)}
          onGuardada={() => {
            setEdicion(null);
            recargar();
          }}
        />
      )}
    </div>
  );
}
