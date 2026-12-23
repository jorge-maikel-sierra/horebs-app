'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Linea, LineaPizza, PoliticaMitad } from './pedido';
import { NEGOCIO } from '@/lib/negocio';

export type Servicio = 'mesa' | 'recoger' | 'domicilio';

export type DatosServicio = {
  servicio: Servicio;
  mesa: string;
  nombre: string;
  telefono: string;
  horaEstimada: string;
  direccion: string;
  barrio: string;
  referencias: string;
  costoDomicilio: number;
  origen: string;
  campanaId: string | null;
  usarPuntos: boolean;
  /** Descuento manual en pesos (el cajero lo ajusta en el pie del pedido). */
  descuento: number;
};

export const DATOS_VACIOS: DatosServicio = {
  servicio: 'mesa',
  mesa: '',
  nombre: '',
  telefono: '',
  horaEstimada: '',
  direccion: '',
  barrio: '',
  referencias: '',
  costoDomicilio: NEGOCIO.costoDomicilio,
  origen: 'mostrador',
  campanaId: null,
  usarPuntos: false,
  descuento: 0,
};

type Borrador = { lineas: Linea[]; datos: DatosServicio; guardadoEn: number };

// El borrador vive en el navegador solo para no perder un pedido a medias si
// se cierra la pestaña. La venta definitiva se persiste en el API.
const CLAVE = 'horebs-pos-borrador-v1';
const CLAVE_POLITICA = 'horebs-pos-politica-mitad';

function leerBorrador(clave: string): Borrador | null {
  try {
    const crudo = localStorage.getItem(clave);
    return crudo ? (JSON.parse(crudo) as Borrador) : null;
  } catch {
    return null;
  }
}

/** `clave` separa los borradores: el salón guarda uno por mesa. */
export function usePedidoPos(clave = CLAVE) {
  // Este hook solo corre después de que RequireRol validó la sesión en el
  // cliente, así que leer localStorage al iniciar no rompe la hidratación.
  const [inicial] = useState(() => {
    const b = typeof window === 'undefined' ? null : leerBorrador(clave);
    return b && b.lineas.length > 0 ? b : null;
  });
  const [lineas, setLineas] = useState<Linea[]>(inicial?.lineas ?? []);
  const [datos, setDatos] = useState<DatosServicio>(inicial ? { ...DATOS_VACIOS, ...inicial.datos } : DATOS_VACIOS);
  const [politica, setPoliticaEstado] = useState<PoliticaMitad>(() => {
    const p = typeof window === 'undefined' ? null : localStorage.getItem(CLAVE_POLITICA);
    return p === 'promedio' || p === 'personalizado' ? p : 'mayor';
  });
  const [recuperado, setRecuperado] = useState(Boolean(inicial));

  useEffect(() => {
    if (lineas.length === 0) localStorage.removeItem(clave);
    else localStorage.setItem(clave, JSON.stringify({ lineas, datos, guardadoEn: Date.now() } satisfies Borrador));
  }, [clave, lineas, datos]);

  const setPolitica = useCallback((p: PoliticaMitad) => {
    setPoliticaEstado(p);
    localStorage.setItem(CLAVE_POLITICA, p);
  }, []);

  const agregarPizza = useCallback((l: Omit<LineaPizza, 'id' | 'enviadaACocina'>) => {
    setLineas((prev) => [...prev, { ...l, id: crypto.randomUUID(), enviadaACocina: false }]);
  }, []);

  const reemplazarPizza = useCallback((id: string, l: Omit<LineaPizza, 'id' | 'enviadaACocina'>) => {
    setLineas((prev) => prev.map((x) => (x.id === id ? { ...l, id, enviadaACocina: false } : x)));
  }, []);

  const agregarSimple = useCallback(
    (s: { productoId: string; varianteId: string; nombre: string; varianteNombre: string; precio: number }) => {
      setLineas((prev) => {
        // Misma bebida o producto: sube la cantidad en vez de duplicar la línea.
        const igual = prev.find((x) => x.tipo === 'simple' && x.varianteId === s.varianteId);
        if (igual) return prev.map((x) => (x === igual ? { ...x, cantidad: x.cantidad + 1 } : x));
        return [...prev, { tipo: 'simple', id: crypto.randomUUID(), ...s, cantidad: 1, enviadaACocina: false }];
      });
    },
    [],
  );

  const cambiarCantidad = useCallback((id: string, delta: number) => {
    setLineas((prev) =>
      prev.flatMap((x) => {
        if (x.id !== id) return [x];
        const cantidad = x.cantidad + delta;
        return cantidad > 0 ? [{ ...x, cantidad }] : [];
      }),
    );
  }, []);

  const duplicar = useCallback((id: string) => {
    setLineas((prev) => {
      const i = prev.findIndex((x) => x.id === id);
      if (i < 0) return prev;
      const copia = { ...prev[i], id: crypto.randomUUID(), cantidad: 1 } as Linea;
      return [...prev.slice(0, i + 1), copia, ...prev.slice(i + 1)];
    });
  }, []);

  const eliminar = useCallback((id: string) => setLineas((prev) => prev.filter((x) => x.id !== id)), []);

  const editarDatos = useCallback((cambios: Partial<DatosServicio>) => setDatos((d) => ({ ...d, ...cambios })), []);

  const vaciar = useCallback(() => {
    setLineas([]);
    setDatos(DATOS_VACIOS);
    setRecuperado(false);
  }, []);

  return {
    lineas,
    datos,
    politica,
    recuperado,
    setPolitica,
    agregarPizza,
    reemplazarPizza,
    agregarSimple,
    cambiarCantidad,
    duplicar,
    eliminar,
    editarDatos,
    vaciar,
    descartarAviso: () => setRecuperado(false),
  };
}
