'use client';

import { useEffect, useMemo, useState } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import CargandoSkeleton from '@/components/CargandoSkeleton';
import EstadoVacio from '@/components/EstadoVacio';
import EncabezadoInventario from '@/components/inventario/EncabezadoInventario';
import RecetaModal from '@/components/inventario/RecetaModal';
import SubrecetaModal from '@/components/inventario/SubrecetaModal';
import { BOTON_PRIMARIO, BOTON_SECUNDARIO, CAMPO, LISTA, PAGINA } from '@/components/inventario/estilos';
import {
  costoTexto,
  type InsumoBasico,
  type Producto,
  type Receta,
  type Subreceta,
} from '@/components/inventario/recetas-tipos';

type Vista = 'recetas' | 'subrecetas';

function Fila({
  nombre,
  enlace,
  sinLigar,
  costo,
  detalle,
  onEditar,
}: {
  nombre: string;
  enlace?: string;
  sinLigar?: boolean;
  costo: string;
  detalle: string;
  onEditar: () => void;
}) {
  return (
    <li className="px-4 py-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-bold">{nombre}</p>
          {enlace && <p className="text-xs text-[color:var(--pos-secundario)]">{enlace}</p>}
          {sinLigar && (
            <span className="mt-0.5 inline-block rounded-full bg-[color:var(--pos-aviso-suave)] px-2 py-0.5 text-xs font-semibold text-[color:var(--pos-aviso)]">
              Sin ligar a un producto
            </span>
          )}
        </div>
        <p className="shrink-0 text-right font-bold tabular-nums">{costo}</p>
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-[color:var(--pos-secundario)]">{detalle}</p>
      <button type="button" onClick={onEditar} className={`${BOTON_SECUNDARIO} mt-2 min-h-9 px-3`}>
        Editar
      </button>
    </li>
  );
}

export default function InventarioRecetasPage() {
  const [insumos, setInsumos] = useState<InsumoBasico[]>([]);
  const [subrecetas, setSubrecetas] = useState<Subreceta[]>([]);
  const [recetas, setRecetas] = useState<Receta[]>([]);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [vista, setVista] = useState<Vista>('recetas');
  const [busqueda, setBusqueda] = useState('');
  const [formulario, setFormulario] = useState<
    { tipo: Vista; receta?: Receta; subreceta?: Subreceta } | null
  >(null);

  function cargarTodo() {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';
    Promise.all([
      adminFetch('/inventario/insumos').then((r) => r.json()),
      adminFetch('/inventario/subrecetas').then((r) => r.json()),
      adminFetch('/inventario/recetas').then((r) => r.json()),
      fetch(`${apiUrl}/catalogo/productos`).then((r) => r.json()),
    ])
      .then(([i, s, r, p]) => {
        setInsumos(i);
        setSubrecetas(s);
        setRecetas(r);
        setProductos(p);
        setError(null);
      })
      .catch(() => setError('No se pudieron cargar las recetas.'))
      .finally(() => setCargando(false));
  }

  useEffect(cargarTodo, []);

  const q = busqueda.trim().toLowerCase();
  const recetasVisibles = useMemo(
    () => recetas.filter((r) => !q || `${r.nombre} ${r.producto_nombre ?? ''}`.toLowerCase().includes(q)),
    [recetas, q],
  );
  const subrecetasVisibles = useMemo(
    () => subrecetas.filter((s) => !q || s.nombre.toLowerCase().includes(q)),
    [subrecetas, q],
  );
  const sinLigar = recetas.filter((r) => !r.variante_id).length;
  const esRecetas = vista === 'recetas';

  return (
    <div className={PAGINA}>
      <EncabezadoInventario
        descripcion="Qué insumos gasta cada producto y cuánto cuesta prepararlo."
        accion={
          <button
            type="button"
            onClick={() => setFormulario({ tipo: vista })}
            className={BOTON_PRIMARIO}
          >
            {esRecetas ? 'Nueva receta' : 'Nueva subreceta'}
          </button>
        }
      />

      {!cargando && !error && (
        <div className="mt-4 flex items-center gap-2">
          <div role="group" aria-label="Qué ver" className="flex shrink-0 gap-1 rounded-xl bg-[color:var(--pos-skeleton)] p-1">
            {(
              [
                ['recetas', `Recetas (${recetas.length})`],
                ['subrecetas', `Subrecetas (${subrecetas.length})`],
              ] as const
            ).map(([valor, etiqueta]) => (
              <button
                key={valor}
                type="button"
                aria-pressed={vista === valor}
                onClick={() => setVista(valor)}
                className={`min-h-8 rounded-lg px-3 text-sm font-semibold transition-colors ${
                  vista === valor
                    ? 'bg-[color:var(--pos-superficie)] text-[color:var(--pos-texto)] shadow-sm'
                    : 'text-[color:var(--pos-secundario)]'
                }`}
              >
                {etiqueta}
              </button>
            ))}
          </div>
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar"
            aria-label="Buscar receta"
            className={`${CAMPO} min-w-0 flex-1 sm:max-w-xs`}
          />
        </div>
      )}

      {cargando && <CargandoSkeleton />}
      {error && <p role="alert" className="mt-6 text-sm text-[color:var(--pos-error)]">{error}</p>}

      {!cargando && !error && esRecetas && (
        <>
          <p className="mt-3 px-1 text-xs text-[color:var(--pos-secundario)]">
            {sinLigar > 0
              ? `${sinLigar} sin ligar a un producto: esas no descuentan stock al vender.`
              : 'Cada receta descuenta stock automáticamente al vender su producto.'}
          </p>
          {recetasVisibles.length === 0 ? (
            <EstadoVacio>
              {q ? 'Ninguna receta coincide con lo que buscas.' : 'Aún no hay recetas. Crea la primera con «Nueva receta».'}
            </EstadoVacio>
          ) : (
            <ul className={`mt-2 ${LISTA}`}>
              {recetasVisibles.map((r) => (
                <Fila
                  key={r.id}
                  nombre={r.nombre}
                  enlace={r.producto_nombre ? `${r.producto_nombre} (${r.variante_nombre})` : undefined}
                  sinLigar={!r.variante_id}
                  costo={costoTexto(r.costo_calculado)}
                  detalle={r.componentes
                    .map(
                      (c) =>
                        `${c.cantidad_necesaria_g} g ${c.tipo_componente === 'insumo' ? c.insumo_nombre : c.subreceta_nombre}`,
                    )
                    .join(' · ')}
                  onEditar={() => setFormulario({ tipo: 'recetas', receta: r })}
                />
              ))}
            </ul>
          )}
        </>
      )}

      {!cargando && !error && !esRecetas && (
        <>
          <p className="mt-3 px-1 text-xs text-[color:var(--pos-secundario)]">
            Preparaciones que se reutilizan en varias recetas, como la masa o la salsa.
          </p>
          {subrecetasVisibles.length === 0 ? (
            <EstadoVacio>
              {q ? 'Ninguna subreceta coincide con lo que buscas.' : 'Aún no hay subrecetas. Crea la primera con «Nueva subreceta».'}
            </EstadoVacio>
          ) : (
            <ul className={`mt-2 ${LISTA}`}>
              {subrecetasVisibles.map((s) => (
                <Fila
                  key={s.id}
                  nombre={s.nombre}
                  enlace={`Rinde ${s.rendimiento_g.toLocaleString('es-CO')} g por lote`}
                  costo={`${costoTexto(s.costo_calculado)} / lote`}
                  detalle={s.componentes.map((c) => `${c.cantidad_necesaria_g} g ${c.insumo_nombre}`).join(' · ')}
                  onEditar={() => setFormulario({ tipo: 'subrecetas', subreceta: s })}
                />
              ))}
            </ul>
          )}
        </>
      )}

      {formulario?.tipo === 'recetas' && (
        <RecetaModal
          editar={formulario.receta ?? null}
          insumos={insumos}
          subrecetas={subrecetas}
          productos={productos}
          onCerrar={() => setFormulario(null)}
          onGuardada={() => {
            setFormulario(null);
            cargarTodo();
          }}
        />
      )}
      {formulario?.tipo === 'subrecetas' && (
        <SubrecetaModal
          editar={formulario.subreceta ?? null}
          insumos={insumos}
          onCerrar={() => setFormulario(null)}
          onGuardada={() => {
            setFormulario(null);
            cargarTodo();
          }}
        />
      )}
    </div>
  );
}
