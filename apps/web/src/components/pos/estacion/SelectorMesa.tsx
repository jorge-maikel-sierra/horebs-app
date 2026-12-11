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
    <div role="group" aria-label="Mesa" className="space-y-1.5">
      <p className="text-xs font-semibold text-[color:var(--pos-secundario)]">
        {valor ? `Mesa elegida: ${valor}` : 'Elige la mesa'}
      </p>
      <div className="grid max-h-40 grid-cols-3 gap-2 overflow-y-auto">
        {mesas.map((m) => {
          const ocupada = m.ocupacion !== null;
          const elegida = m.nombre === valor;
          return (
            <button
              key={m.id}
              type="button"
              aria-pressed={elegida}
              onClick={() => onCambio(elegida ? '' : m.nombre)}
              className={`min-h-14 min-w-0 rounded-lg border-2 px-1 py-1 text-center text-sm font-bold leading-tight ${
                elegida
                  ? 'border-[color:var(--pos-primario)] bg-[color:var(--pos-suave)] text-[color:var(--pos-marca)]'
                  : ocupada
                    ? 'border-amber-400 bg-amber-50 text-amber-950 dark:bg-amber-950/40 dark:text-amber-100'
                    : 'border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-100'
              }`}
            >
              <span className="block truncate">{m.nombre}</span>
              <span className="block text-[11px] font-semibold opacity-80">
                {ocupada ? 'Ocupada' : 'Libre'}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
