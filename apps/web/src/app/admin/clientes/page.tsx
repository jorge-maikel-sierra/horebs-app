'use client';

import { useEffect, useRef, useState } from 'react';
import AvisoFlotante from '@/components/AvisoFlotante';
import FiltrosClientes from '@/components/clientes/FiltrosClientes';
import Paginacion from '@/components/clientes/Paginacion';
import ProgramaFidelidad from '@/components/clientes/ProgramaFidelidad';
import ResumenClientes from '@/components/clientes/ResumenClientes';
import FilaCliente from '@/components/clientes/FilaCliente';
import { BOTON_SECUNDARIO, LISTA, PAGINA, TARJETA } from '@/components/formulario/estilos';
import EncabezadoPagina from '@/components/panel/EncabezadoPagina';
import { adminFetch } from '@/lib/admin-fetch';
import {
  POR_PAGINA,
  terminosBusqueda,
  type Directorio,
  type OrdenClientes,
  type Segmento,
} from '@/lib/clientes-directorio';
import { hoyBogota } from '@/lib/semana';
import { useAviso } from '@/lib/use-aviso';
import { useDebounced } from '@/lib/use-debounced';
import { useRol } from '@/lib/use-rol';
import CargandoSkeleton from '@/components/CargandoSkeleton';

const NUMERO = new Intl.NumberFormat('es-CO');

export default function AdminClientesPage() {
  const { rol } = useRol();
  const esAdmin = rol === 'admin';
  const { aviso, mostrar } = useAviso();
  const [hoy] = useState(hoyBogota);

  const [q, setQ] = useState('');
  const [segmento, setSegmento] = useState<Segmento>('todos');
  const [orden, setOrden] = useState<OrdenClientes>('auto');
  const [pagina, setPagina] = useState(1);
  const [version, setVersion] = useState(0);
  const [valorPunto, setValorPunto] = useState<number | null>(null);
  const listaRef = useRef<HTMLDivElement>(null);

  // La búsqueda se envía al servidor con un pequeño debounce (también la
  // página, para no disparar una consulta por cada tecla).
  const aplicados = useDebounced(
    { q: q.trim(), segmento, orden, pagina, version },
    250,
  );
  const ruta = `/admin/clientes?${new URLSearchParams({
    vista: 'directorio',
    q: aplicados.q,
    segmento: aplicados.segmento,
    orden: aplicados.orden,
    pagina: String(aplicados.pagina),
    por_pagina: String(POR_PAGINA),
  })}`;

  // `version` sube al reintentar: no viaja en la URL, pero
  // sí debe volver a disparar la consulta.
  const clave = `${ruta}|${aplicados.version}`;

  // Se conserva el resultado anterior mientras llega el nuevo: la lista no parpadea.
  const [resultado, setResultado] = useState<{
    ruta: string;
    datos: Directorio | null;
    fallo: boolean;
  } | null>(null);

  useEffect(() => {
    let vigente = true;
    adminFetch(ruta)
      .then((res) => (res.ok ? (res.json() as Promise<Directorio>) : null))
      .catch(() => null)
      .then((datos) => {
        if (!vigente) return;
        setResultado((previo) => ({
          ruta: clave,
          datos: datos ?? previo?.datos ?? null,
          fallo: datos === null,
        }));
      });
    return () => {
      vigente = false;
    };
    // `ruta` ya está contenida en `clave`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);

  const datos = resultado?.datos ?? null;
  const actualizando = resultado?.ruta !== clave;
  const primeraCarga = resultado === null;
  const fallo = resultado?.fallo === true && !actualizando;
  const terminos = terminosBusqueda(aplicados.q);

  function cambiarQ(valor: string) {
    setQ(valor);
    setPagina(1);
  }
  function cambiarSegmento(valor: Segmento) {
    setSegmento(valor);
    setPagina(1);
  }
  function cambiarOrden(valor: OrdenClientes) {
    setOrden(valor);
    setPagina(1);
  }
  function irAPagina(valor: number) {
    setPagina(valor);
    listaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function limpiar() {
    setQ('');
    setSegmento('todos');
    setPagina(1);
  }

  const hayFiltros = q.trim() !== '' || segmento !== 'todos';

  return (
    <div className={PAGINA}>
      <EncabezadoPagina titulo="Clientes" />

      <div className="mt-5">
        <ResumenClientes
          resumen={datos?.resumen ?? null}
          valorPunto={valorPunto}
        />
      </div>

      {esAdmin && (
        <div className="mt-3">
          <ProgramaFidelidad
            onConfig={(c) => setValorPunto(c.valorPuntoPesos)}
            onAviso={mostrar}
          />
        </div>
      )}

      <div className="mt-6">
        <FiltrosClientes
          q={q}
          onQ={cambiarQ}
          segmento={segmento}
          onSegmento={cambiarSegmento}
          orden={orden}
          onOrden={cambiarOrden}
          conteos={datos?.conteos ?? null}
        />
      </div>

      <div ref={listaRef} className="scroll-mt-20" aria-busy={actualizando}>
        <p
          role="status"
          aria-live="polite"
          className="mt-3 min-h-5 text-apoyo text-tinta-2 sm:mt-5 tabular-nums"
        >
          {datos && (
            <>
              <span className="font-bold text-tinta">
                {NUMERO.format(datos.total)}
              </span>{' '}
              cliente{datos.total === 1 ? '' : 's'}
              {aplicados.q && <> para “{aplicados.q}”</>}
            </>
          )}
        </p>

        {primeraCarga && <CargandoSkeleton filas={6} />}

        {fallo && !datos && (
          <div className="mt-3 rounded-tarjeta bg-peligro-suave p-5 text-apoyo text-peligro">
            <p className="font-semibold">
              No se pudo cargar la lista de clientes.
            </p>
            <button
              type="button"
              onClick={() => setVersion((v) => v + 1)}
              className={`${BOTON_SECUNDARIO} mt-3`}
            >
              Reintentar
            </button>
          </div>
        )}

        {datos && datos.items.length === 0 && (
          <div className={`${TARJETA} mt-3 flex flex-col items-center py-12 text-center`}>
            <p className="text-titular">
              {hayFiltros ? 'Ningún cliente coincide' : 'Todavía no hay clientes'}
            </p>
            <p className="mt-1 max-w-sm text-apoyo text-tinta-2">
              {hayFiltros
                ? 'Prueba con menos palabras o cambia el tipo de cliente.'
                : 'Los clientes aparecen aquí cuando hacen su primer pedido.'}
            </p>
            {hayFiltros && (
              <button type="button" onClick={limpiar} className={`${BOTON_SECUNDARIO} mt-4`}>
                Limpiar filtros
              </button>
            )}
          </div>
        )}

        {datos && datos.items.length > 0 && (
          <div
            key={resultado?.ruta}
            className={`mt-2 transition-opacity ${actualizando ? 'opacity-60' : ''}`}
          >
            <ul className={LISTA}>
              {datos.items.map((c) => (
                <FilaCliente key={c.id} cliente={c} hoy={hoy} terminos={terminos} />
              ))}
            </ul>
          </div>
        )}
      </div>

      {datos && (
        <Paginacion
          pagina={datos.pagina}
          paginas={datos.paginas}
          total={datos.total}
          porPagina={datos.por_pagina}
          onCambiar={irAPagina}
        />
      )}

      <AvisoFlotante aviso={aviso} />
    </div>
  );
}
