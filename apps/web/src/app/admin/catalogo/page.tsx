'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';
import { formatPrecio } from '@/lib/formato';
import { useAviso } from '@/lib/use-aviso';
import { useRol } from '@/lib/use-rol';
import AvisoFlotante from '@/components/AvisoFlotante';
import CargandoSkeleton from '@/components/CargandoSkeleton';
import EstadoVacio from '@/components/EstadoVacio';
import Interruptor from '@/components/formulario/Interruptor';
import ModalBase from '@/components/ModalBase';
import {
  BOTON_PRINCIPAL,
  BOTON_SECUNDARIO,
  BOTON_TEXTO,
  CAMPO,
  LISTA,
  PAGINA,
} from '@/components/formulario/estilos';
import Segmentado from '@/components/formulario/Segmentado';
import EncabezadoPagina from '@/components/panel/EncabezadoPagina';

type Variante = { id: string; nombre: string; precio: number; activo: boolean };
type Producto = {
  id: string;
  nombre: string;
  categoria: string;
  activo: boolean;
  destacado: boolean;
  variantes: Variante[];
};

/** Modal para editar los precios de todas las variantes de un producto; guarda solo las que cambiaron. */
function ModalEditarPrecios({
  producto,
  guardando,
  onGuardar,
  onCerrar,
}: {
  producto: Producto;
  guardando: boolean;
  onGuardar: (cambios: { id: string; precio: number }[]) => void;
  onCerrar: () => void;
}) {
  const { variantes } = producto;
  const [valores, setValores] = useState<Record<string, string>>(() =>
    Object.fromEntries(variantes.map((v) => [v.id, String(v.precio)])),
  );
  const cambios = variantes
    .filter((v) => {
      const t = (valores[v.id] ?? '').trim();
      return t !== '' && Number(t) !== v.precio;
    })
    .map((v) => ({ id: v.id, precio: Number(valores[v.id]) }));
  return (
    <ModalBase
      titulo="Editar precios"
      subtitulo={producto.nombre}
      ancho="sm"
      cerrarConFondo={false}
      bloqueado={guardando}
      onCerrar={onCerrar}
      pie={
        <div className="grid grid-cols-2 gap-2">
          <button type="button" disabled={guardando} onClick={onCerrar} className={BOTON_SECUNDARIO}>
            Cancelar
          </button>
          <button
            type="button"
            disabled={guardando || cambios.length === 0}
            onClick={() => onGuardar(cambios)}
            className={BOTON_PRINCIPAL}
          >
            {guardando ? 'Guardando…' : 'Guardar'}
          </button>
        </div>
      }
    >
      <div className="space-y-3">
        {variantes.map((v) => (
          <label
            key={v.id}
            className="flex items-center justify-between gap-3 text-apoyo"
          >
            <span className="min-w-0">{v.nombre}</span>
            <input
              inputMode="numeric"
              aria-label={`Precio ${v.nombre}`}
              value={valores[v.id] ?? ''}
              onChange={(e) =>
                setValores((prev) => ({ ...prev, [v.id]: e.target.value.replace(/\D/g, '') }))
              }
              className={`${CAMPO} !w-36 text-right tabular-nums`}
            />
          </label>
        ))}
      </div>
    </ModalBase>
  );
}

function FilaProducto({
  p,
  esAdmin,
  guardando,
  onAgotar,
  onPrecios,
}: {
  p: Producto;
  esAdmin: boolean;
  guardando: boolean;
  onAgotar: () => void;
  onPrecios: (cambios: { id: string; precio: number }[]) => Promise<void>;
}) {
  const [editando, setEditando] = useState(false);
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 sm:px-5">
      <div className="min-w-0 flex-1">
        <h3 className={`text-titular ${p.activo ? '' : 'text-tinta-2'}`}>
          {p.nombre}
          {p.destacado && (
            <span className="ml-2 rounded-full bg-marca-sol px-2 py-0.5 align-middle text-nota text-sobre-sol">
              Destacado
            </span>
          )}
        </h3>
        <p className="text-apoyo text-tinta-2">
          {p.variantes.map((v, i) => (
            <span key={v.id} className="inline-block">
              {v.nombre} <span className="text-tinta tabular-nums">{formatPrecio(v.precio)}</span>
              {i < p.variantes.length - 1 && <span className="mx-1.5">·</span>}
            </span>
          ))}
        </p>
        {esAdmin && (
          <button
            type="button"
            disabled={guardando}
            onClick={() => setEditando(true)}
            aria-label={`Cambiar precios de ${p.nombre}`}
            className={`${BOTON_TEXTO} -mb-2 -ml-3`}
          >
            Cambiar precios
          </button>
        )}
      </div>
      <div className="flex shrink-0 flex-col items-center">
        <Interruptor
          encendido={p.activo}
          deshabilitado={guardando}
          etiqueta={`${p.nombre} disponible`}
          onCambiar={onAgotar}
        />
        <span aria-hidden="true" className={`text-nota ${p.activo ? 'text-exito' : 'text-peligro'}`}>
          {p.activo ? 'Disponible' : 'Agotado'}
        </span>
      </div>
      {editando && (
        <ModalEditarPrecios
          producto={p}
          guardando={guardando}
          onCerrar={() => setEditando(false)}
          onGuardar={async (cambios) => {
            await onPrecios(cambios);
            setEditando(false);
          }}
        />
      )}
    </li>
  );
}

export default function CatalogoPage() {
  const { aviso, mostrar } = useAviso();
  const { rol } = useRol();
  const [productos, setProductos] = useState<Producto[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [vista, setVista] = useState<'todos' | 'agotados'>('todos');

  const cargar = useCallback(async () => {
    try {
      const res = await adminFetch('/admin/productos');
      if (!res.ok) throw new Error(await leerErrorApi(res, 'No se pudo cargar el catálogo.'));
      setProductos(await res.json());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error desconocido.');
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void cargar();
  }, [cargar]);

  async function guardar(ruta: string, cuerpo: object, ok: string) {
    setGuardando(true);
    try {
      const res = await adminFetch(ruta, { method: 'PATCH', body: JSON.stringify(cuerpo) });
      if (!res.ok) throw new Error(await leerErrorApi(res, 'No se pudo guardar el cambio.'));
      const nuevo: Producto = await res.json();
      setProductos((prev) => (prev ?? []).map((x) => (x.id === nuevo.id ? nuevo : x)));
      mostrar(ok);
    } catch (err) {
      mostrar(err instanceof Error ? err.message : 'No se pudo guardar el cambio.');
    } finally {
      setGuardando(false);
    }
  }

  const agotados = (productos ?? []).filter((p) => !p.activo).length;
  // Por categoría, en el orden en que las manda el API.
  const grupos = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    const mapa = new Map<string, Producto[]>();
    for (const p of productos ?? []) {
      if (vista === 'agotados' && p.activo) continue;
      if (q && !`${p.nombre} ${p.categoria}`.toLowerCase().includes(q)) continue;
      mapa.set(p.categoria, [...(mapa.get(p.categoria) ?? []), p]);
    }
    return [...mapa];
  }, [productos, busqueda, vista]);

  return (
    <div className={PAGINA}>
      <EncabezadoPagina
        titulo="Catálogo"
        detalle="Apaga lo que se acabó: deja de venderse en la página, el bot y la caja."
      />
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Segmentado
          etiqueta="Mostrar"
          valor={vista}
          onCambiar={setVista}
          opciones={[
            { valor: 'todos', texto: 'Todos', conteo: productos?.length },
            { valor: 'agotados', texto: 'Agotados', conteo: productos ? agotados : undefined },
          ]}
        />
        <input
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar producto"
          aria-label="Buscar producto o categoría"
          className={`${CAMPO} flex-1 basis-56 sm:max-w-sm`}
        />
      </div>
      {error && (
        <p role="alert" className="mt-4 text-apoyo text-peligro">
          {error}
        </p>
      )}
      {productos === null && !error && <CargandoSkeleton filas={5} />}
      {productos && grupos.length === 0 && (
        <EstadoVacio>
          {vista === 'agotados' && !busqueda ? 'Todo está disponible.' : 'Ningún producto coincide.'}
        </EstadoVacio>
      )}
      {grupos.map(([categoria, lista]) => (
        <section key={categoria} aria-label={categoria} className="mt-6">
          <h2 className="mb-2 text-titular">{categoria}</h2>
          <ul className={LISTA}>
            {lista.map((p) => (
              <FilaProducto
                key={p.id}
                p={p}
                esAdmin={rol === 'admin'}
                guardando={guardando}
                onAgotar={() =>
                  guardar(
                    `/admin/productos/${p.id}`,
                    { activo: !p.activo },
                    p.activo ? `${p.nombre} agotado` : `${p.nombre} disponible`,
                  )
                }
                onPrecios={async (cambios) => {
                  for (const c of cambios) {
                    await guardar(
                      `/admin/productos/${p.id}/variantes/${c.id}`,
                      { precio: c.precio },
                      'Precio actualizado',
                    );
                  }
                }}
              />
            ))}
          </ul>
        </section>
      ))}
      <AvisoFlotante aviso={aviso} />
    </div>
  );
}
