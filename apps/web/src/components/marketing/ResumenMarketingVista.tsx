'use client';

import { useMemo, useRef } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useRecurso } from '@/components/anuncios/use-recurso';
import type { Tablero } from '@/components/anuncios/anuncios.tipos';
import type { TableroAds } from '@/components/google-ads/google-ads.tipos';
import ErrorInforme from '@/components/informes/ErrorInforme';
import PestanasInforme, { propsPanel } from '@/components/informes/PestanasInforme';
import { useInforme } from '@/components/informes/use-informe';
import MenuPedido from '@/components/pedidos/MenuPedido';
import DemandaOperacion from '@/components/marketing/DemandaOperacion';
import ReputacionFidelidad from '@/components/marketing/ReputacionFidelidad';
import SeccionEmbudos from '@/components/marketing/SeccionEmbudos';
import SeccionRentabilidad from '@/components/marketing/SeccionRentabilidad';
import { EsqueletoEjecutivo, EsqueletoNegocio } from '@/components/marketing/Esqueletos';
import SeccionAudiencia from '@/components/marketing/SeccionAudiencia';
import SeccionCampanasTodas from '@/components/marketing/SeccionCampanasTodas';
import SeccionCanales from '@/components/marketing/SeccionCanales';
import SeccionEjecutivo from '@/components/marketing/SeccionEjecutivo';
import SelectorRango from '@/components/marketing/SelectorRango';
import type { CampanaConResultado } from '@/lib/campanas-mensajeria';
import { etiquetaRango, hoyBogota, rangoAnterior } from '@/lib/informes-rango';
import {
  economiaPublicidad,
  indicadoresClave,
  indicadoresRetorno,
  indicadoresUnitarios,
} from '@/lib/marketing-indicadores';
import { useMetricasMarketing } from '@/lib/use-metricas-marketing';
import { descargarCsv, reporteCsv } from '@/lib/marketing-csv';
import {
  campanasUnificadas,
  canales,
  hallazgos,
  totalesDelPeriodo,
  type Fuentes,
} from '@/lib/marketing-resumen';
import { sumarDias } from '@/lib/semana';

const ICONO_CSV = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14" />
  </svg>
);
const ICONO_IMPRIMIR = (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7 9V4h10v5M7 18H5a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-2M7 14h10v6H7z" />
  </svg>
);

const RANGOS = [
  { dias: 7, etiqueta: '7 días' },
  { dias: 30, etiqueta: '30 días' },
  { dias: 90, etiqueta: '90 días' },
] as const;
type Dias = (typeof RANGOS)[number]['dias'];
const DIAS_DEFECTO: Dias = 30;
const GRUPO = 'marketing';
const VISTAS = [
  { key: 'ejecutivo', label: 'Ejecutivo' },
  { key: 'rentabilidad', label: 'Rentabilidad' },
  { key: 'embudos', label: 'Embudos' },
  { key: 'canales', label: 'Canales' },
  { key: 'campanas', label: 'Campañas' },
  { key: 'audiencia', label: 'Clientes' },
  { key: 'operacion', label: 'Operación y reputación' },
] as const;
type Vista = (typeof VISTAS)[number]['key'];

function useFuentes(dias: Dias) {
  const rango = useMemo(() => {
    const hasta = hoyBogota();
    return { desde: sumarDias(hasta, 1 - dias), hasta };
  }, [dias]);
  const previo = useMemo(() => rangoAnterior(rango.desde, rango.hasta), [rango]);
  const q = `desde=${rango.desde}&hasta=${rango.hasta}`;
  const ventas = useInforme(rango.desde, rango.hasta);
  const meta = useRecurso<Tablero>(`/admin/anuncios?desde=${rango.desde}`, 'No se pudo cargar Meta.');
  const google = useRecurso<TableroAds>(`/admin/google-ads?${q}`, 'No se pudo cargar Google Ads.');
  const propias = useRecurso<{ campanas: CampanaConResultado[] }>(
    `/admin/campanas-mensajeria/resultados?desde=${previo.desde}`,
    'No se pudieron cargar las campañas propias.',
  );
  const resenas = useRecurso<unknown[]>('/admin/resenas?estado=para_revisar', 'No se pudieron cargar las reseñas.');
  const negocio = useMetricasMarketing(rango.desde, rango.hasta);
  const lista = [meta, google, propias, negocio];
  const fuentes: Fuentes = {
    informe: ventas.informe,
    anterior: ventas.anterior,
    meta: meta.datos,
    google: google.datos,
    propias: propias.datos?.campanas ?? null,
  };
  return {
    rango,
    previo,
    fuentes,
    // Las del rango anterior no sirven junto a la inversión del nuevo.
    metricas: negocio.cargando || negocio.error ? null : negocio.datos,
    resenas: resenas.datos?.length ?? 0,
    errorVentas: ventas.error,
    reintentarVentas: ventas.reintentar,
    fallidas: lista.filter((r) => r.error),
    // Hasta que cada fuente rápida responda (con datos o con error), los
    // totales y los pendientes saldrían a medias.
    primeraCarga: [meta, google, propias].some((r) => !r.datos && !r.error) || (!resenas.datos && !resenas.error),
    calculando: negocio.cargando,
    // Sin las métricas lentas: lo que ya está en pantalla no se atenúa por ellas.
    actualizando: ventas.cargando || [meta, google, propias].some((r) => r.cargando),
    cargando: ventas.cargando || lista.some((r) => r.cargando),
  };
}

export default function ResumenMarketingVista() {
  const sp = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const barraRef = useRef<HTMLDivElement>(null);
  const vista: Vista = VISTAS.find((v) => v.key === sp.get('vista'))?.key ?? 'ejecutivo';
  const dias: Dias = RANGOS.find((r) => r.dias === Number(sp.get('rango')))?.dias ?? DIAS_DEFECTO;
  const d = useFuentes(dias);
  const { fuentes: f, rango } = d;
  const t = totalesDelPeriodo(f, rango, d.previo);
  const porCanal = canales(f, rango);
  const campanas = campanasUnificadas(f, rango);
  const economia = economiaPublicidad(t.actual, porCanal, d.metricas);
  const m = d.metricas;
  const noDisponible = (
    <p className="mt-5 rounded-tarjeta bg-superficie p-6 text-apoyo text-tinta-2">
      Las métricas del negocio no están disponibles.
    </p>
  );
  const pendiente = (paneles?: boolean) => (d.calculando ? <EsqueletoNegocio paneles={paneles} /> : noDisponible);

  function actualizar(clave: string, valor: string | null) {
    const p = new URLSearchParams(sp.toString());
    if (valor === null) p.delete(clave);
    else p.set(clave, valor);
    router.replace(`${pathname}?${p.toString()}`, { scroll: false });
  }

  function cambiarVista(v: Vista) {
    actualizar('vista', v === 'ejecutivo' ? null : v);
    const barra = barraRef.current;
    if (barra && window.scrollY > barra.offsetTop) window.scrollTo({ top: barra.offsetTop, behavior: 'instant' });
  }

  function exportar() {
    if (!f.informe) return;
    descargarCsv(
      `marketing-horebs-${rango.desde}-${rango.hasta}.csv`,
      reporteCsv({
        ...rango,
        totales: t.actual,
        canales: porCanal,
        campanas,
        informe: f.informe,
        metricas: m ? [...indicadoresClave(economia, m), ...indicadoresRetorno(economia), ...indicadoresUnitarios(economia, m)] : [],
      }),
    );
  }

  const selector = (ancho?: boolean) => (
    <SelectorRango
      opciones={RANGOS}
      dias={dias}
      ancho={ancho}
      onCambiar={(n) => actualizar('rango', n === DIAS_DEFECTO ? null : String(n))}
    />
  );
  // Con una carga a medias el archivo saldría con cifras de dos períodos.
  const listo = Boolean(f.informe) && !d.cargando && !d.primeraCarga;

  const secciones = f.informe && !d.primeraCarga
    ? {
        ejecutivo: (
          <SeccionEjecutivo
            informe={f.informe}
            google={f.google}
            totales={t}
            hallazgos={hallazgos(f, d.resenas)}
            canales={porCanal}
            negocio={m ? { metricas: m, clave: indicadoresClave(economia, m) } : null}
            calculando={d.calculando}
          />
        ),
        rentabilidad: m ? <SeccionRentabilidad economia={economia} metricas={m} /> : pendiente(),
        embudos: (
          <SeccionEmbudos informe={f.informe} canales={porCanal} economia={economia} metricas={m} calculando={d.calculando} />
        ),
        canales: <SeccionCanales canales={porCanal} />,
        campanas: <SeccionCampanasTodas campanas={campanas} />,
        audiencia: (
          <SeccionAudiencia informe={f.informe} ciclo={m?.ciclo_vida ?? null} calculando={d.calculando} />
        ),
        operacion: m ? (
          <div className="mt-5 space-y-6">
            <DemandaOperacion economia={m.economia} demanda={m.demanda} />
            <ReputacionFidelidad metricas={m} />
          </div>
        ) : (
          pendiente(true)
        ),
      }
    : null;

  return (
    <div className="@container p-4 sm:p-6 lg:p-8">
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 data-titulo-pagina className="sr-only text-titulo-grande text-tinta sm:not-sr-only">
            Marketing
          </h1>
          <p className="text-nota text-tinta-2 tabular-nums sm:mt-1 sm:text-apoyo">
            {etiquetaRango(rango.desde, rango.hasta)}
            <span className="hidden sm:inline"> · incluye hoy, que va incompleto</span>
          </p>
        </div>
        <div className="print:hidden">
          <MenuPedido
            etiqueta="Exportar e imprimir"
            opciones={[
              { etiqueta: 'Exportar CSV', icono: ICONO_CSV, onSelect: exportar, deshabilitada: !listo },
              { etiqueta: 'Imprimir o PDF', icono: ICONO_IMPRIMIR, onSelect: () => window.print(), deshabilitada: !listo },
            ]}
          />
        </div>
      </header>

      <div className="mt-2 @5xl:hidden print:hidden">{selector(true)}</div>
      <div
        ref={barraRef}
        className="sticky top-[61px] z-20 -mx-4 mt-3 border-b border-linea bg-fondo px-4 py-2.5 sm:-mx-6 sm:px-6 lg:top-0 lg:-mx-8 lg:px-8 print:hidden"
      >
        <div className="flex items-center gap-3">
          <div
            data-tira-deslizable
            className="tira-desvanecida relative -mx-4 min-w-0 flex-1 overflow-x-auto px-4 [scrollbar-width:none] @7xl:mx-0 @7xl:overflow-visible @7xl:px-0 @7xl:[mask-image:none] [&::-webkit-scrollbar]:hidden"
          >
            <PestanasInforme
              vistas={[...VISTAS]}
              activa={vista}
              onCambiar={cambiarVista}
              grupo={GRUPO}
              etiqueta="Secciones del resumen de marketing"
              className="w-max min-w-full"
            />
          </div>
          <div className="ml-auto hidden @5xl:block">{selector()}</div>
        </div>
        {d.cargando && f.informe && (
          <span aria-hidden="true" className="absolute inset-x-0 bottom-0 h-0.5 overflow-hidden bg-acento-suave">
            <span className="bg-accion animate-barra-carga absolute inset-y-0 w-1/3" />
          </span>
        )}
      </div>

      {d.errorVentas && <ErrorInforme mensaje={d.errorVentas} onReintentar={d.reintentarVentas} />}
      {d.fallidas.map((r) => (
        <ErrorInforme
          key={r.error}
          titulo="Una fuente no respondió: sus cifras y los totales que la usan quedan sin dato"
          mensaje={r.error ?? ''}
          onReintentar={r.recargar}
        />
      ))}
      {!secciones &&
        !d.errorVentas &&
        (vista === 'ejecutivo' ? <EsqueletoEjecutivo /> : <EsqueletoNegocio paneles />)}

      {/* Las cuatro se montan para que el informe impreso salga completo. */}
      {secciones && (
        <div aria-busy={d.actualizando} className={`transition-opacity duration-200 ${d.actualizando ? 'opacity-50' : ''}`}>
          {VISTAS.map((v) => (
            <div
              key={v.key}
              {...propsPanel(v.key, GRUPO)}
              className={`outline-none print:block ${v.key === vista ? '' : 'hidden'}`}
            >
              <h2 className="mt-8 hidden text-titulo-hoja print:block">{v.label}</h2>
              {secciones[v.key]}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
