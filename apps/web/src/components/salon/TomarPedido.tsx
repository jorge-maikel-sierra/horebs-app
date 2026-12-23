'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import ModalBase from '@/components/ModalBase';
import ModalConfirmar from '@/components/ModalConfirmar';
import { BOTON_PRINCIPAL, BOTON_TEXTO } from '@/components/formulario/estilos';
import AvisoRecuperado from '@/components/pos/estacion/AvisoRecuperado';
import CatalogoPos from '@/components/pos/estacion/CatalogoPos';
import ConfiguradorPizza, { ElegirVariante } from '@/components/pos/estacion/ConfiguradorPizza';
import MovilCarrito from '@/components/pos/estacion/MovilCarrito';
import Icono from '@/components/tienda/Icono';
import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';
import { formatPrecio } from '@/lib/formato';
import { esPizza, type Categoria, type Producto } from '@/lib/pos/catalogo';
import { armarItemsVenta, subtotal, type LineaPizza } from '@/lib/pos/pedido';
import { usePedidoPos } from '@/lib/pos/use-pedido';
import type { PedidoSalon } from '@/lib/salon';
import CarritoSalon from './CarritoSalon';

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';
const MAX_NOTAS = 1000;

function useCatalogo() {
  const [estado, setEstado] = useState<{
    productos: Producto[];
    categorias: Categoria[];
    cargando: boolean;
    error: string | null;
  }>({ productos: [], categorias: [], cargando: true, error: null });

  useEffect(() => {
    Promise.all([
      fetch(`${API}/catalogo/categorias`).then((r) => r.json() as Promise<Categoria[]>),
      fetch(`${API}/catalogo/productos`).then((r) => r.json() as Promise<Producto[]>),
    ])
      .then(([categorias, productos]) => setEstado({ productos, categorias, cargando: false, error: null }))
      .catch(() =>
        setEstado((e) => ({
          ...e,
          cargando: false,
          error: 'No se pudo cargar el catálogo. Revisa la conexión y recarga.',
        })),
      );
  }, []);

  return estado;
}

/** El mesero arma el pedido de una mesa y lo manda a cocina; se cobra en la caja. */
export default function TomarPedido({ mesa }: { mesa: string }) {
  const pedido = usePedidoPos(`horebs-salon-borrador-${mesa}`);
  const { lineas, datos } = pedido;
  const { productos, categorias, cargando, error: errorCatalogo } = useCatalogo();
  const [configurando, setConfigurando] = useState<{ producto: Producto; editar?: LineaPizza } | null>(null);
  const [eligiendo, setEligiendo] = useState<Producto | null>(null);
  const [nota, setNota] = useState('');
  const [confirmarVaciar, setConfirmarVaciar] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [enviado, setEnviado] = useState<PedidoSalon | null>(null);
  // Doble toque: el estado `enviando` llega tarde; la referencia bloquea al instante.
  const enVuelo = useRef(false);

  // Mitad y mitad cobra siempre el sabor de mayor valor: aquí no se elige política.
  const total = subtotal(lineas, productos, 'mayor');

  function editarLinea(id: string) {
    const l = lineas.find((x) => x.id === id);
    if (l?.tipo !== 'pizza') return;
    const producto = productos.find((x) => x.id === l.sabor1Id);
    if (producto) setConfigurando({ producto, editar: l });
  }

  async function enviar() {
    if (enVuelo.current) return;
    enVuelo.current = true;
    setEnviando(true);
    setError(null);
    try {
      const { items, notas } = armarItemsVenta(lineas, productos, 'mayor');
      const res = await adminFetch('/admin/salon/pedidos', {
        method: 'POST',
        body: JSON.stringify({
          mesa,
          cliente_nombre: datos.nombre.trim() || undefined,
          notas: [nota.trim(), notas].filter(Boolean).join('\n').slice(0, MAX_NOTAS) || undefined,
          // Sin precio: lo pone el API desde el catálogo.
          items: items.map(({ variante_id, variante_mitad_id, cantidad }) => ({
            variante_id,
            variante_mitad_id,
            cantidad,
          })),
        }),
      });
      if (!res.ok) throw new Error(await leerErrorApi(res, 'No se pudo enviar el pedido.'));
      setEnviado((await res.json()) as PedidoSalon);
      pedido.vaciar();
      setNota('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo enviar el pedido.');
    } finally {
      enVuelo.current = false;
      setEnviando(false);
    }
  }

  const carrito = (
    <CarritoSalon
      mesa={mesa}
      lineas={lineas}
      catalogo={productos}
      total={total}
      nombre={datos.nombre}
      nota={nota}
      enviando={enviando}
      error={error}
      onNombre={(nombre) => pedido.editarDatos({ nombre })}
      onNota={setNota}
      onCantidad={pedido.cambiarCantidad}
      onDuplicar={pedido.duplicar}
      onEliminar={pedido.eliminar}
      onEditar={editarLinea}
      onVaciar={() => setConfirmarVaciar(true)}
      onEnviar={() => void enviar()}
    />
  );

  return (
    <div className="relative min-h-0 flex-1">
      <div className="absolute inset-0 flex flex-col">
        <header className="flex min-h-14 shrink-0 items-center gap-1 px-4">
          <Link href="/admin/mesas" className={`${BOTON_TEXTO} -ml-3 max-lg:hidden`}>
            <Icono nombre="atras" tamano={20} /> Mesas
          </Link>
          <h1 className="truncate text-titulo-hoja">Pedido de {mesa}</h1>
        </header>
        {pedido.recuperado && <AvisoRecuperado onCerrar={pedido.descartarAviso} />}
        <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)] md:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_400px]">
          <CatalogoPos
            productos={productos}
            categorias={categorias}
            cargando={cargando}
            error={errorCatalogo}
            onElegir={(p) => (esPizza(p) ? setConfigurando({ producto: p }) : setEligiendo(p))}
          />
          <div className="hidden h-full min-h-0 md:block">{carrito}</div>
        </div>
        <MovilCarrito total={total} cantidad={lineas.reduce((a, l) => a + l.cantidad, 0)}>
          {carrito}
        </MovilCarrito>
      </div>

      {configurando && (
        <ConfiguradorPizza
          pizza={configurando.producto}
          catalogo={productos}
          politica="mayor"
          inicial={configurando.editar}
          onCancelar={() => setConfigurando(null)}
          onGuardar={(l) => {
            if (configurando.editar) pedido.reemplazarPizza(configurando.editar.id, l);
            else pedido.agregarPizza(l);
            setConfigurando(null);
          }}
        />
      )}
      {eligiendo && (
        <ElegirVariante
          producto={eligiendo}
          onCancelar={() => setEligiendo(null)}
          onElegir={(varianteId, varianteNombre, precio) => {
            pedido.agregarSimple({
              productoId: eligiendo.id,
              varianteId,
              nombre: eligiendo.nombre,
              varianteNombre,
              precio,
            });
            setEligiendo(null);
          }}
        />
      )}
      {confirmarVaciar && (
        <ModalConfirmar
          titulo="¿Descartar el pedido?"
          descripcion={`Se borra lo que llevas anotado de ${mesa}.`}
          textoConfirmar="Descartar"
          textoCancelar="Seguir editando"
          peligro
          onConfirmar={() => {
            pedido.vaciar();
            setNota('');
            setConfirmarVaciar(false);
          }}
          onCancelar={() => setConfirmarVaciar(false)}
        />
      )}
      {enviado && (
        <ModalBase
          titulo="Pedido en cocina"
          ancho="sm"
          onCerrar={() => setEnviado(null)}
          pie={
            <Link href="/admin/mesas" className={`${BOTON_PRINCIPAL} w-full`}>
              Volver a las mesas
            </Link>
          }
        >
          <div className="space-y-1 text-center">
            <p className="text-titulo-grande tabular-nums">{formatPrecio(enviado.total)}</p>
            <p className="text-apoyo text-tinta-2">{enviado.mesa} · se cobra en la caja</p>
          </div>
        </ModalBase>
      )}
    </div>
  );
}
