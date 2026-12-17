'use client';

import { formatFecha, formatPrecio } from '@/lib/formato';
import { CANAL_CAMPANA_LABEL, type CampanaConResultado } from '@/lib/campanas-mensajeria';

const COLOR_CANAL: Record<string, string> = {
  whatsapp_business: 'bg-exito-suave text-exito',
  whatsapp_bot: 'bg-exito-suave text-exito',
  messenger: 'bg-relleno text-tinta',
  instagram: 'bg-relleno text-tinta',
};

function Metrica({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-nota text-tinta-2">{etiqueta}</dt>
      <dd className="mt-0.5 truncate text-titular text-tinta tabular-nums">{valor}</dd>
    </div>
  );
}

export default function TarjetaCampana({
  campana: c,
  ocupada,
  onEditar,
  onCambiarActiva,
}: {
  campana: CampanaConResultado;
  ocupada: boolean;
  onEditar: () => void;
  onCambiarActiva: () => void;
}) {
  const r = c.resultado;
  return (
    <li
      className={`bg-superficie flex flex-col overflow-hidden rounded-tarjeta ${
        c.activa ? '' : 'opacity-60'
      }`}
    >
      {c.creativo_url && (
        <div className="aspect-video bg-relleno">
          {c.creativo_tipo === 'video' ? (
            <video src={c.creativo_url} controls preload="metadata" className="h-full w-full object-contain" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- creativo del bucket público de Supabase
            <img src={c.creativo_url} alt={`Creativo de ${c.nombre}`} loading="lazy" className="h-full w-full object-cover" />
          )}
        </div>
      )}
      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-2.5 py-1 text-nota font-semibold ${COLOR_CANAL[c.canal] ?? ''}`}>
            {CANAL_CAMPANA_LABEL[c.canal]}
          </span>
          <span className="text-nota text-tinta-2">{formatFecha(c.enviada_en)}</span>
          {!c.activa && (
            <span className="rounded-full bg-relleno px-2.5 py-1 text-nota font-semibold text-tinta-2">
              Inactiva
            </span>
          )}
        </div>
        <p className="mt-2 font-semibold text-tinta">{c.nombre}</p>
        <p className="mt-1 line-clamp-3 text-apoyo whitespace-pre-line text-tinta-2">{c.mensaje}</p>

        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-linea pt-4">
          <Metrica etiqueta="Pedidos" valor={String(r.pedidos)} />
          <Metrica etiqueta="Ventas" valor={formatPrecio(r.ventas)} />
          <Metrica etiqueta="Costo" valor={c.costo != null ? formatPrecio(c.costo) : 'Sin dato'} />
          <Metrica etiqueta="Retorno (ventas / costo)" valor={r.roas != null ? `${r.roas}x` : '—'} />
          <Metrica etiqueta="Costo por pedido" valor={r.costo_por_pedido != null ? formatPrecio(r.costo_por_pedido) : '—'} />
          <Metrica etiqueta="Utilidad bruta" valor={formatPrecio(r.utilidad_bruta)} />
        </dl>

        <div className="mt-auto flex gap-2 pt-4">
          <button
            type="button"
            onClick={onEditar}
            disabled={ocupada}
            className="presionable h-11 flex-1 rounded-control text-apoyo font-semibold text-tinta disabled:opacity-50 bg-relleno"
          >
            Editar
          </button>
          <button
            type="button"
            onClick={onCambiarActiva}
            disabled={ocupada}
            className="presionable h-11 flex-1 rounded-control text-apoyo font-semibold text-tinta disabled:opacity-50 bg-relleno"
          >
            {c.activa ? 'Desactivar' : 'Activar'}
          </button>
        </div>
      </div>
    </li>
  );
}
