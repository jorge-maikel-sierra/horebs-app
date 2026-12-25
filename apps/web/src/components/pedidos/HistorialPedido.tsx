'use client';

import { useEffect, useState } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import { ESTADO_LABEL, PAGO_LABEL, formatFecha } from './TarjetaPedido';

interface Registro {
  id: number;
  usuario_email: string | null;
  usuario_rol: string | null;
  accion: string;
  cambios: Record<string, { de: unknown; a: unknown }>;
  created_at: string;
}

const CAMPO: Record<string, string> = {
  estado: 'Estado',
  metodo_pago: 'Pago',
  cobrado: 'Cobro',
  items: 'Productos',
  total: 'Total',
  domiciliario: 'Domiciliario',
};

function valor(campo: string, v: unknown): string {
  if (v === null || v === undefined) return 'sin asignar';
  if (campo === 'estado') return ESTADO_LABEL[String(v)] ?? String(v);
  if (campo === 'metodo_pago') return PAGO_LABEL[String(v)] ?? String(v);
  if (campo === 'cobrado') return v ? 'cobrado' : 'sin cobrar';
  return String(v);
}

function resumen(r: Registro): string {
  if (r.accion === 'eliminar') return 'Eliminó el pedido';
  return Object.entries(r.cambios)
    .map(([campo, c]) => `${CAMPO[campo] ?? campo}: ${valor(campo, c.de)} → ${valor(campo, c.a)}`)
    .join(' · ');
}

/** Quién cambió el pedido y cuándo, para saber por qué salió de cocina. */
export default function HistorialPedido({ pedidoId }: { pedidoId: string }) {
  const [registros, setRegistros] = useState<Registro[] | null>(null);
  const [fallo, setFallo] = useState(false);

  useEffect(() => {
    let vigente = true;
    adminFetch(`/admin/pedidos/${pedidoId}/historial`)
      .then(async (res) => {
        if (!res.ok) throw new Error('fallo');
        const datos: Registro[] = await res.json();
        if (vigente) setRegistros(datos);
      })
      .catch(() => vigente && setFallo(true));
    return () => {
      vigente = false;
    };
  }, [pedidoId]);

  return (
    <section className="mt-3 border-t border-linea pt-2">
      <span className="block text-nota font-medium text-tinta-2">Historial de cambios</span>
      {fallo ? (
        <p className="mt-1 text-apoyo text-tinta-2">No se pudo cargar el historial.</p>
      ) : registros === null ? (
        <p className="mt-1 text-apoyo text-tinta-2">Cargando…</p>
      ) : registros.length === 0 ? (
        <p className="mt-1 text-apoyo text-tinta-2">Sin cambios registrados.</p>
      ) : (
        <ul className="mt-1 space-y-1.5 text-apoyo text-tinta-2">
          {registros.map((r) => (
            <li key={r.id}>
              <span className="tabular-nums">{formatFecha(r.created_at)}</span> ·{' '}
              {r.usuario_email ?? 'Sistema'}
              {r.usuario_rol ? ` (${r.usuario_rol})` : ''}
              <br />
              {resumen(r)}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
