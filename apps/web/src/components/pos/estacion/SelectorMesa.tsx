'use client';

import { useEffect, useState } from 'react';
import { adminFetch } from '@/lib/admin-fetch';

type MesaSalon = {
  id: string;
  nombre: string;
  capacidad: number;
  ocupacion: { pedido_id: string; total: number; created_at: string } | null;
};

const REFRESCO_MS = 30_000;

/**
 * Elige la mesa entre las que se configuran en el módulo Mesas, mostrando
 * cuáles están libres u ocupadas. Si no hay mesas configuradas o no se
 * pueden leer, queda el campo de texto de antes para no frenar la venta.
 */
export default function SelectorMesa({
  valor,
  onCambio,
  campo,
  demo,
}: {
  valor: string;
  onCambio: (mesa: string) => void;
  campo: string;
  demo?: boolean;
}) {
  const [mesas, setMesas] = useState<MesaSalon[] | null>(null);

  useEffect(() => {
    if (demo) return;
    let vivo = true;
    const cargar = async () => {
      try {
        const res = await adminFetch('/admin/mesas');
        if (res.ok && vivo) setMesas(await res.json());
      } catch {
        // Sin conexión: se queda con lo último que se vio.
      }
    };
    cargar();
    const t = setInterval(cargar, REFRESCO_MS);
    return () => {
      vivo = false;
      clearInterval(t);
    };
  }, [demo]);

  if (!mesas || mesas.length === 0) {
    return (
      <input
        aria-label="Número de mesa"
        className={campo}
        placeholder="Mesa (ej. 5)"
        value={valor}
        onChange={(e) => onCambio(e.target.value)}
        maxLength={10}
      />
    );
  }

  return (
    <div role="group" aria-label="Mesa">
      <p className="mb-1.5 text-nota">Mesa</p>
      <div className="flex gap-2 overflow-x-auto [scrollbar-width:none]">
        {mesas.map((m) => {
          const ocupada = m.ocupacion !== null;
          const elegida = m.nombre === valor;
          return (
            <button
              key={m.id}
              type="button"
              aria-pressed={elegida}
              onClick={() => onCambio(elegida ? '' : m.nombre)}
              className={`presionable min-h-12 shrink-0 rounded-control px-3 text-apoyo ${
                elegida
                  ? 'bg-tinta font-semibold text-superficie'
                  : ocupada
                    ? 'bg-aviso-suave text-aviso'
                    : 'bg-relleno'
              }`}
            >
              {m.nombre}
              {ocupada && <span className="block text-nota">Ocupada</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
