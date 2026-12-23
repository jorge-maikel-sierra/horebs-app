'use client';

import { useCallback, useEffect, useState } from 'react';
import { BOTON_SECUNDARIO, TARJETA } from '@/components/formulario/estilos';
import Segmentado from '@/components/formulario/Segmentado';
import { adminFetch } from '@/lib/admin-fetch';
import {
  FILTROS_ACTIVIDAD,
  agruparPorDia,
  esFallo,
  etiquetaCanal,
  etiquetaEstado,
  filtrarActividad,
  type ActividadCliente,
  type EventoActividad,
  type FiltroActividad,
} from '@/lib/actividad-cliente';

const HORA = new Intl.DateTimeFormat('es-CO', {
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'America/Bogota',
});

const DIA = new Intl.DateTimeFormat('es-CO', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'America/Bogota',
});

const AUTOR: Record<EventoActividad['autor'], string> = {
  cliente: 'Cliente',
  bot: 'Bot',
  persona: 'Equipo',
  sistema: 'Automático',
};

function Evento({ e }: { e: EventoActividad }) {
  const entrante = e.direccion === 'entrante';
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <span className="text-nota text-tinta-2 tabular-nums">
          {HORA.format(new Date(e.ocurrio_en))}
        </span>
        <span
          className={`rounded-full px-2 py-0.5 text-nota ${
            entrante ? 'bg-acento-suave text-acento-tinta' : 'bg-relleno text-tinta-2'
          }`}
        >
          {entrante ? '← ' : e.direccion === 'saliente' ? '→ ' : ''}
          {AUTOR[e.autor]} · {etiquetaCanal(e.canal)}
        </span>
        {e.estado && (
          <span
            className={`rounded-full px-2 py-0.5 text-nota ${
              esFallo(e.estado) ? 'bg-peligro-suave text-peligro' : 'bg-exito-suave text-exito'
            }`}
          >
            {etiquetaEstado(e.estado)}
          </span>
        )}
      </div>
      <p className="mt-1 text-apoyo font-medium text-tinta">{e.titulo}</p>
      {e.detalle && (
        <p className="mt-0.5 whitespace-pre-wrap break-words text-apoyo text-tinta-2">
          {e.detalle}
        </p>
      )}
    </li>
  );
}

function Resumen({ datos }: { datos: ActividadCliente }) {
  return (
    <div className="mt-3 flex flex-wrap gap-2 text-nota">
      <span className="rounded-full bg-relleno px-2.5 py-1 text-tinta-2">
        {datos.conversaciones.length === 1
          ? '1 chat'
          : `${datos.conversaciones.length} chats`}
      </span>
      <span className="rounded-full bg-relleno px-2.5 py-1 text-tinta-2">
        {datos.anuncios.length === 0
          ? 'Sin anuncios'
          : datos.anuncios.length === 1
            ? '1 anuncio'
            : `${datos.anuncios.length} anuncios`}
      </span>
      {datos.sin_promociones && (
        <span className="rounded-full bg-peligro-suave px-2.5 py-1 text-peligro">
          No quiere promociones
        </span>
      )}
    </div>
  );
}

/** Mini CRM: todo lo que se le ha dicho y enviado al cliente, y lo que él hizo, en orden. */
export default function LineaTiempoCliente({ clienteId }: { clienteId: string }) {
  const [datos, setDatos] = useState<ActividadCliente | null>(null);
  const [eventos, setEventos] = useState<EventoActividad[]>([]);
  const [error, setError] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [filtro, setFiltro] = useState<FiltroActividad>('todo');

  const cargar = useCallback(
    async (antes?: string) => {
      setCargando(true);
      try {
        const query = antes ? `?antes=${encodeURIComponent(antes)}` : '';
        const res = await adminFetch(`/admin/clientes/${clienteId}/actividad${query}`);
        if (!res.ok) throw new Error('actividad');
        const pagina = (await res.json()) as ActividadCliente;
        setDatos(pagina);
        setEventos((previos) => (antes ? [...previos, ...pagina.eventos] : pagina.eventos));
        setError(false);
      } catch {
        setError(true);
      } finally {
        setCargando(false);
      }
    },
    [clienteId],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- carga inicial al abrir el cliente
    void cargar();
  }, [cargar]);

  const visibles = filtrarActividad(eventos, filtro);
  const grupos = agruparPorDia(visibles);

  return (
    <section className={`${TARJETA} mt-4`} aria-labelledby="titulo-actividad">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="titulo-actividad" className="text-titular">
          Comunicación y actividad
        </h2>
        <Segmentado
          etiqueta="Filtrar actividad"
          opciones={FILTROS_ACTIVIDAD}
          valor={filtro}
          onCambiar={setFiltro}
        />
      </div>
      {datos && <Resumen datos={datos} />}

      {error && (
        <p className="mt-4 text-apoyo text-peligro" role="alert">
          No se pudo cargar la actividad.{' '}
          <button type="button" className="underline" onClick={() => void cargar()}>
            Reintentar
          </button>
        </p>
      )}

      {!error && !cargando && grupos.length === 0 && (
        <p className="mt-4 text-apoyo text-tinta-2">
          {eventos.length === 0
            ? 'Todavía no hay mensajes ni envíos registrados para este cliente.'
            : 'Nada de este tipo en lo cargado.'}
        </p>
      )}

      {grupos.map((g) => (
        <div key={g.dia} className="mt-4">
          <h3 className="text-nota font-semibold uppercase text-tinta-2">
            {DIA.format(new Date(`${g.dia}T12:00:00-05:00`))}
          </h3>
          <ul className="divide-y divide-linea">
            {g.eventos.map((e) => (
              <Evento key={e.id} e={e} />
            ))}
          </ul>
        </div>
      ))}

      {cargando && <div className="esqueleto mt-4 h-14 w-full rounded-tarjeta" aria-hidden="true" />}

      {datos?.siguiente && !cargando && (
        <button
          type="button"
          className={`${BOTON_SECUNDARIO} mt-4`}
          onClick={() => void cargar(datos.siguiente ?? undefined)}
        >
          Ver más antiguos
        </button>
      )}
    </section>
  );
}
