'use client';

import { useState } from 'react';
import ModalConfirmar from '@/components/ModalConfirmar';
import { BOTON_AVANZAR, BOTON_SECUNDARIO, TARJETA } from '@/components/formulario/estilos';
import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';
import { formatHora, formatPrecio } from '@/lib/formato';
import { enlaceMapa, enlaceWhatsApp, estadoReparto, terminado, type Reparto } from '@/lib/repartos';

type Paso = NonNullable<Reparto['siguiente']>;

function Cobro({ r }: { r: Reparto }) {
  if (r.cobro === 'efectivo') {
    return (
      <div className="mt-4 flex items-end justify-between gap-3 rounded-foto bg-aviso-suave px-4 py-3 text-aviso">
        <span className="text-apoyo">{r.estado === 'entregado' ? 'Cobraste en efectivo' : 'Cobra en efectivo'}</span>
        <strong className="text-titulo-hoja tabular-nums">{formatPrecio(r.total)}</strong>
      </div>
    );
  }
  if (r.cobro === 'pendiente') {
    return (
      <p className="mt-4 rounded-foto bg-peligro-suave px-4 py-3 text-apoyo text-peligro">
        El pago de {formatPrecio(r.total)} no está confirmado. Pregunta en la caja antes de salir.
      </p>
    );
  }
  return (
    <p className="mt-4 rounded-foto bg-exito-suave px-4 py-3 text-apoyo text-exito">
      Ya está pagado: no cobres nada.
    </p>
  );
}

/** Los productos y las notas: mitades, adicionales y observaciones van en las notas. */
function Contenido({ r }: { r: Reparto }) {
  return (
    <>
      <ul className="mt-4 space-y-1 border-t border-linea pt-4 text-apoyo">
        {r.items.map((i, n) => (
          <li key={n} className="flex gap-2">
            <span className="shrink-0 font-semibold tabular-nums">{i.cantidad}×</span>
            <span className="min-w-0 [overflow-wrap:anywhere]">
              {i.producto_nombre}
              {i.variante_nombre && <span className="text-tinta-2"> {i.variante_nombre}</span>}
            </span>
          </li>
        ))}
      </ul>
      {r.notas && (
        <p className="mt-3 text-nota whitespace-pre-line text-tinta-2 [overflow-wrap:anywhere]">{r.notas}</p>
      )}
    </>
  );
}

/** Un domicilio: a dónde va, a quién, qué lleva y cuánto se cobra. */
export default function TarjetaReparto({ reparto: r, onCambio }: { reparto: Reparto; onCambio: () => Promise<void> }) {
  // El paso que se le preguntó al abrir el aviso: si el pedido cambia mientras
  // está abierto (la cocina lo despacha, el refresco de 20 s), el aviso se cierra
  // en vez de cambiar de pregunta y mandar otro paso.
  const [paso, setPaso] = useState<Paso | null>(null);
  const confirmando = paso !== null && paso === r.siguiente ? paso : null;
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const estado = estadoReparto(r.estado);
  const hora = r.programado_para ? `Entregar a las ${formatHora(r.programado_para)}` : formatHora(r.created_at);

  async function avanzar() {
    if (!confirmando) return;
    setOcupado(true);
    setError(null);
    const res = await adminFetch(`/admin/repartos/${r.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ estado: confirmando }),
    }).catch(() => null);
    if (!res?.ok) {
      setError(res ? await leerErrorApi(res, 'No se pudo actualizar.') : 'Sin conexión. Inténtalo de nuevo.');
    }
    setPaso(null);
    await onCambio();
    setOcupado(false);
  }

  return (
    <article className={`${TARJETA} flex h-full flex-col`}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-nota text-tinta-2 tabular-nums">
          #{r.id.slice(0, 8)} · {hora}
        </p>
        <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-nota ${estado.tono}`}>{estado.texto}</span>
      </div>
      <h2 className="mt-2 text-titulo-hoja [overflow-wrap:anywhere]">{r.direccion || 'Sin dirección'}</h2>
      <p className="mt-1 text-apoyo text-tinta-2">{r.cliente}</p>

      {r.estado !== 'cancelado' && (
        <div className="mt-4 flex flex-wrap gap-2">
          {!terminado(r) && r.direccion && (
            <a href={enlaceMapa(r.direccion)} target="_blank" rel="noreferrer" className={`${BOTON_SECUNDARIO} flex-1`}>
              Mapa
            </a>
          )}
          {r.telefono && (
            <>
              <a href={`tel:${r.telefono}`} className={`${BOTON_SECUNDARIO} flex-1`}>
                Llamar
              </a>
              <a href={enlaceWhatsApp(r.telefono)} target="_blank" rel="noreferrer" className={`${BOTON_SECUNDARIO} flex-1`}>
                WhatsApp
              </a>
            </>
          )}
        </div>
      )}

      {r.estado !== 'cancelado' && <Cobro r={r} />}
      <Contenido r={r} />

      {error && (
        <p role="alert" className="mt-3 text-apoyo text-peligro">
          {error}
        </p>
      )}
      {r.siguiente && (
        <div className="mt-4 flex flex-1 items-end">
          <button
            type="button"
            disabled={ocupado}
            onClick={() => setPaso(r.siguiente)}
            className={`${BOTON_AVANZAR} min-h-14 w-full`}
          >
            {r.siguiente === 'entregado' ? 'Ya lo entregué' : 'Ya lo llevo'}
          </button>
        </div>
      )}
      {confirmando && (
        <ModalConfirmar
          titulo={confirmando === 'entregado' ? '¿Lo entregaste?' : '¿Ya tienes el pedido?'}
          descripcion={
            confirmando === 'entregado'
              ? r.cobro === 'efectivo'
                ? `Confirma que recibiste ${formatPrecio(r.total)} en efectivo. No se puede deshacer desde aquí.`
                : 'No se puede deshacer desde aquí.'
              : 'Úsalo cuando salgas con la comida: al cliente se le avisa que va en camino.'
          }
          textoConfirmar={confirmando === 'entregado' ? 'Sí, entregado' : 'Sí, voy en camino'}
          textoCancelar="Volver"
          cargando={ocupado}
          onConfirmar={() => void avanzar()}
          onCancelar={() => setPaso(null)}
        />
      )}
    </article>
  );
}
