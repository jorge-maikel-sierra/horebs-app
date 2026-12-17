'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { adminFetch } from '@/lib/admin-fetch';
import { leerErrorApi } from '@/lib/error-api';
import { formatPrecio } from '@/lib/formato';
import { esPizza, type Categoria, type Producto } from '@/lib/pos/catalogo';
import { DEMO_CATEGORIAS, DEMO_PRODUCTOS, DEMO_TURNO } from '@/lib/pos/demo-datos';
import { armarItemsVenta, nombreDeMesa, subtotal as sumarSubtotal, type LineaPizza } from '@/lib/pos/pedido';
import { usePedidoPos } from '@/lib/pos/use-pedido';
import { camposCampana } from '@/components/pos/SelectorCampana';
import type { TurnoDto } from '@/lib/pos/turno';
import ModalBase from '@/components/ModalBase';
import { BOTON_PELIGRO, BOTON_PRINCIPAL, BOTON_SECUNDARIO } from '@/components/formulario/estilos';
import Icono from '@/components/tienda/Icono';
import EstacionShell from '@/components/pos/estacion/EstacionShell';
import CatalogoPos from '@/components/pos/estacion/CatalogoPos';
import ConfiguradorPizza, { ElegirVariante } from '@/components/pos/estacion/ConfiguradorPizza';
import AvisoRecuperado from '@/components/pos/estacion/AvisoRecuperado';
import CarritoPos, { type SaldoPuntos } from '@/components/pos/estacion/CarritoPos';
import ModalCobro, { type PagoConfirmado } from '@/components/pos/estacion/ModalCobro';

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';
const ETIQUETA_MEDIO: Record<string, string> = { efectivo: 'Efectivo', tarjeta: 'Tarjeta', nequi: 'Nequi', daviplata: 'Daviplata', transferencia: 'Transferencia' };

type Resultado = { total: number; puntos_ganados?: number; cambio: number; medio: string; aCocina: boolean; demo?: boolean; sinCocina?: boolean; porCobrar?: boolean };

export default function EstacionPos({ demo = false, embebido = false }: { demo?: boolean; embebido?: boolean }) {
  const pedido = usePedidoPos();
  const { lineas, datos, politica } = pedido;
  const [productos, setProductos] = useState<Producto[]>(demo ? DEMO_PRODUCTOS : []);
  const [categorias, setCategorias] = useState<Categoria[]>(demo ? DEMO_CATEGORIAS : []);
  const [cargando, setCargando] = useState(!demo);
  const [errorCatalogo, setErrorCatalogo] = useState<string | null>(null);
  const [turno, setTurno] = useState<TurnoDto | null>(demo ? DEMO_TURNO : null);
  const [cargandoTurno, setCargandoTurno] = useState(!demo);
  const [montoInicial, setMontoInicial] = useState('');
  const [errorTurno, setErrorTurno] = useState<string | null>(null);
  const [configurando, setConfigurando] = useState<{ producto: Producto; editar?: LineaPizza } | null>(null);
  const [eligiendo, setEligiendo] = useState<Producto | null>(null);
  const [cobrando, setCobrando] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [errorCobro, setErrorCobro] = useState<string | null>(null);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [saldo, setSaldo] = useState<SaldoPuntos | null>(null);
  const [confirmarVaciar, setConfirmarVaciar] = useState(false);
  // Doble clic: el estado `enviando` llega tarde; la referencia bloquea al instante.
  const enVuelo = useRef(false);

  useEffect(() => {
    if (demo) return;
    Promise.all([
      fetch(`${API}/catalogo/categorias`).then((r) => r.json() as Promise<Categoria[]>),
      fetch(`${API}/catalogo/productos`).then((r) => r.json() as Promise<Producto[]>),
    ])
      .then(([c, p]) => { setCategorias(c); setProductos(p); })
      .catch(() => setErrorCatalogo('No se pudo cargar el catálogo. Revisa la conexión y recarga.'))
      .finally(() => setCargando(false));
  }, [demo]);

  useEffect(() => {
    if (demo) return;
    adminFetch('/turnos/actual')
      .then(async (res) => {
        if (res.ok) setTurno(((await res.json()) as { turno: TurnoDto | null }).turno);
      })
      .finally(() => setCargandoTurno(false));
  }, [demo]);

  async function abrirCaja(e: FormEvent) {
    e.preventDefault();
    setErrorTurno(null);
    const monto = Number(montoInicial);
    if (!Number.isFinite(monto) || monto < 0 || montoInicial === '') return setErrorTurno('Ingresa la base inicial (puede ser 0).');
    if (demo) return setTurno(DEMO_TURNO);
    const res = await adminFetch('/turnos', { method: 'POST', body: JSON.stringify({ monto_inicial: monto }) });
    if (!res.ok) return setErrorTurno(await leerErrorApi(res, 'No se pudo abrir la caja.'));
    setTurno((await res.json()) as TurnoDto);
  }

  const sub = useMemo(() => sumarSubtotal(lineas, productos, politica), [lineas, productos, politica]);
  const domicilio = datos.servicio === 'domicilio' ? datos.costoDomicilio : 0;
  const descuento = Math.min(Math.max(0, datos.descuento ?? 0), sub + domicilio);
  const total = sub + domicilio - descuento;

  function elegirProducto(p: Producto) {
    if (esPizza(p)) setConfigurando({ producto: p });
    else setEligiendo(p);
  }

  function editarLinea(id: string) {
    const l = lineas.find((x) => x.id === id);
    if (l?.tipo !== 'pizza') return;
    const p = productos.find((x) => x.id === l.sabor1Id);
    if (p) setConfigurando({ producto: p, editar: l });
  }

  function textoServicio(): string[] {
    const t: string[] = [];
    if (datos.servicio === 'mesa' && datos.mesa.trim()) t.push(`MESA ${datos.mesa.trim()}`);
    if (datos.servicio === 'recoger') t.push(`RECOGER${datos.horaEstimada.trim() ? ` ${datos.horaEstimada.trim()}` : ''}`);
    if (datos.servicio === 'domicilio') t.push(`DOMICILIO${datos.barrio.trim() ? ` · ${datos.barrio.trim()}` : ''}${datos.referencias.trim() ? ` · ${datos.referencias.trim()}` : ''}`);
    return t;
  }

  function enviarSinCobrar() {
    setErrorCobro(null);
    void confirmarCobro({ medio: 'efectivo', recibido: 0, referencia: '', aCocina: true, porCobrar: true });
  }

  async function confirmarCobro(pago: PagoConfirmado) {
    if (enVuelo.current) return;
    enVuelo.current = true;
    setEnviando(true);
    setErrorCobro(null);
    try {
      const { items, notas } = armarItemsVenta(lineas, productos, politica);
      const notasVenta = [
        ...textoServicio(),
        pago.medio === 'nequi' || pago.medio === 'daviplata' ? `Pago ${ETIQUETA_MEDIO[pago.medio]}` : '',
        pago.referencia ? `Ref. ${pago.referencia}` : '',
        notas ?? '',
      ].filter(Boolean).join('\n').slice(0, 1000);
      const domicilioDireccion = [datos.direccion.trim(), datos.barrio.trim()].filter(Boolean).join(', ');
      if (demo) {
        // Demostración: nada se envía al API; se simula la respuesta de la venta.
        const totalDemo = items.reduce((a, i) => a + i.cantidad * i.precio_unitario, 0) + domicilio;
        setResultado({ total: totalDemo, cambio: Math.max(0, pago.recibido - totalDemo), medio: pago.medio, aCocina: pago.aCocina, demo: true, porCobrar: pago.porCobrar });
        setCobrando(false);
        pedido.vaciar();
        return;
      }
      const cuerpo = (conEstado: boolean, conMesa = true) =>
        JSON.stringify({
          cliente: { nombre: datos.nombre.trim() || 'Cliente ocasional', telefono: datos.telefono.trim() || undefined },
          modalidad: datos.servicio === 'mesa' ? 'local' : datos.servicio === 'recoger' ? 'retiro' : 'domicilio',
          direccion_entrega: datos.servicio === 'domicilio' ? domicilioDireccion : undefined,
          mesa: conMesa && datos.servicio === 'mesa' && datos.mesa.trim() ? nombreDeMesa(datos.mesa) : undefined,
          costo_domicilio: datos.servicio === 'domicilio' ? datos.costoDomicilio : undefined,
          // El API solo conoce efectivo/transferencia/tarjeta: Nequi y Daviplata son transferencias.
          metodo_pago: pago.medio === 'nequi' || pago.medio === 'daviplata' ? 'transferencia' : pago.medio,
          estado: conEstado ? 'confirmado' : undefined,
          notas: notasVenta || undefined,
          origen: datos.origen,
          ...camposCampana(datos.campanaId),
          items,
          usar_puntos: pago.porCobrar ? undefined : datos.usarPuntos,
          descuento: descuento > 0 ? descuento : undefined,
          por_cobrar: pago.porCobrar ? true : undefined,
        });
      const enviar = (conEstado: boolean, conMesa = true) => adminFetch('/admin/ventas', { method: 'POST', body: cuerpo(conEstado, conMesa) });
      let res = await enviar(pago.aCocina);
      // API sin el campo `mesa` todavía: se reintenta sin él (la mesa queda en las notas).
      if (res.status === 400 && (await res.clone().text()).includes('mesa')) res = await enviar(pago.aCocina, false);
      let aCocina = pago.aCocina;
      // API todavía sin el campo `estado` (deploy pendiente): la validación lo
      // rechaza antes de escribir nada, así que es seguro reintentar sin él y avisar.
      if (aCocina && !pago.porCobrar && res.status === 400 && (await res.clone().text()).includes('estado')) {
        aCocina = false;
        res = await enviar(false, false);
      }
      if (!res.ok) throw new Error(await leerErrorApi(res, 'No se pudo registrar la venta.'));
      const venta = (await res.json()) as { total: number; puntos_ganados?: number };
      setResultado({ total: venta.total, puntos_ganados: venta.puntos_ganados, cambio: Math.max(0, pago.recibido - venta.total), medio: pago.medio, aCocina, sinCocina: pago.aCocina && !aCocina, porCobrar: pago.porCobrar });
      setCobrando(false);
      setSaldo(null);
      pedido.vaciar();
    } catch (err) {
      setErrorCobro(err instanceof Error ? err.message : 'No se pudo registrar la venta.');
    } finally {
      enVuelo.current = false;
      setEnviando(false);
    }
  }

  return (
    <EstacionShell embebido={embebido} titulo={demo ? 'Punto de venta · DEMOSTRACIÓN' : 'Punto de venta'} turno={turno}>
      {demo && (
        <div role="note" className="shrink-0 bg-aviso-suave px-4 py-2 text-apoyo font-semibold text-aviso">
          Modo demostración: el catálogo es una copia y nada se guarda ni se cobra.
        </div>
      )}
      {!cobrando && errorCobro && (
        <div role="alert" className="flex shrink-0 items-center justify-between gap-3 bg-peligro-suave px-4 py-2 text-apoyo font-semibold text-peligro">
          <span>{errorCobro}</span>
          <button type="button" onClick={() => setErrorCobro(null)} className="min-h-11 rounded-control px-3 hover:bg-superficie">Cerrar</button>
        </div>
      )}
      {pedido.recuperado && <AvisoRecuperado onCerrar={pedido.descartarAviso} />}
      <div className="grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)] md:grid-cols-[minmax(0,1fr)_360px] xl:grid-cols-[minmax(0,1fr)_400px]">
        <CatalogoPos productos={productos} categorias={categorias} cargando={cargando} error={errorCatalogo} onElegir={elegirProducto} />
        <div className="hidden h-full min-h-0 md:block">
          <CarritoPos
            lineas={lineas} catalogo={productos} politica={politica} datos={datos}
            subtotal={sub} domicilio={domicilio} descuentoPuntos={0} total={total}
            saldo={saldo} turnoAbierto={Boolean(turno)}
            onCambioDatos={pedido.editarDatos} onSaldo={setSaldo} demo={demo}
            onMas={(id) => pedido.cambiarCantidad(id, 1)} onMenos={(id) => pedido.cambiarCantidad(id, -1)}
            onDuplicar={pedido.duplicar} onEliminar={pedido.eliminar} onEditar={editarLinea}
            onCobrar={() => { setErrorCobro(null); setCobrando(true); }}
            onEnviarCocina={enviarSinCobrar} descuento={descuento} onDescuento={(n) => pedido.editarDatos({ descuento: n })}
            onVaciar={() => setConfirmarVaciar(true)}
          />
        </div>
      </div>

      {/* Móvil: el pedido vive en un cajón y el total queda siempre a un toque. */}
      <MovilCarrito total={total} cantidad={lineas.reduce((a, l) => a + l.cantidad, 0)}>
        <CarritoPos
          lineas={lineas} catalogo={productos} politica={politica} datos={datos}
          subtotal={sub} domicilio={domicilio} descuentoPuntos={0} total={total}
          saldo={saldo} turnoAbierto={Boolean(turno)}
          onCambioDatos={pedido.editarDatos} onSaldo={setSaldo} demo={demo}
          onMas={(id) => pedido.cambiarCantidad(id, 1)} onMenos={(id) => pedido.cambiarCantidad(id, -1)}
          onDuplicar={pedido.duplicar} onEliminar={pedido.eliminar} onEditar={editarLinea}
          onCobrar={() => { setErrorCobro(null); setCobrando(true); }}
            onEnviarCocina={enviarSinCobrar} descuento={descuento} onDescuento={(n) => pedido.editarDatos({ descuento: n })}
          onVaciar={() => setConfirmarVaciar(true)}
        />
      </MovilCarrito>

      {configurando && (
        <ConfiguradorPizza
          pizza={configurando.producto} catalogo={productos} politica={politica} inicial={configurando.editar}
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
          producto={eligiendo} onCancelar={() => setEligiendo(null)}
          onElegir={(varianteId, varianteNombre, precio) => {
            pedido.agregarSimple({ productoId: eligiendo.id, varianteId, nombre: eligiendo.nombre, varianteNombre, precio });
            setEligiendo(null);
          }}
        />
      )}
      {cobrando && <ModalCobro total={total} enviando={enviando} error={errorCobro} onConfirmar={confirmarCobro} onCerrar={() => setCobrando(false)} />}

      {confirmarVaciar && (
        <ModalBase titulo="¿Descartar el pedido?" ancho="sm" onCerrar={() => setConfirmarVaciar(false)}
          pie={<div className="flex w-full gap-2"><button type="button" onClick={() => setConfirmarVaciar(false)} className={`${BOTON_SECUNDARIO} flex-1`}>Seguir editando</button><button type="button" onClick={() => { pedido.vaciar(); setSaldo(null); setConfirmarVaciar(false); }} className={`${BOTON_PELIGRO} flex-1`}>Descartar</button></div>}>
          <p className="text-apoyo text-tinta-2">Se borran los productos y los datos del cliente de este pedido. No se puede deshacer.</p>
        </ModalBase>
      )}

      {resultado && (
        <ModalBase titulo={resultado.demo ? 'Venta simulada (demostración)' : resultado.porCobrar ? 'Enviada a cocina' : 'Venta registrada'} ancho="sm" onCerrar={() => setResultado(null)}
          pie={<button type="button" onClick={() => setResultado(null)} className={`${BOTON_PRINCIPAL} w-full`}>Nueva venta</button>}>
          <div className="space-y-1 text-center">
            <p className="text-titulo-grande tabular-nums">{formatPrecio(resultado.total)}</p>
            {resultado.porCobrar ? (
              <p className="text-apoyo font-semibold text-aviso">Por cobrar: la caja la cuenta cuando la cobres desde Pedidos.</p>
            ) : (
              <p className="text-apoyo text-tinta-2">{ETIQUETA_MEDIO[resultado.medio]}{resultado.aCocina ? ' · enviada a cocina' : ''}</p>
            )}
            {resultado.medio === 'efectivo' && !resultado.porCobrar && <p className="text-titular text-exito">Cambio: {formatPrecio(resultado.cambio)}</p>}
            {resultado.sinCocina && <p role="alert" className="text-apoyo font-semibold text-peligro">La venta quedó registrada, pero NO se envió a cocina: el API todavía no está actualizado. Avisa a cocina de palabra.</p>}
            {resultado.puntos_ganados ? <p className="text-apoyo">El cliente ganó {resultado.puntos_ganados} puntos.</p> : null}
          </div>
        </ModalBase>
      )}

      {!cargandoTurno && !turno && (
        <ModalBase titulo="Abre la caja para vender" subtitulo="Cuenta el efectivo que hay al empezar." ancho="sm" cerrarConFondo={false} onCerrar={() => undefined}
          pie={<button form="abrir-caja" type="submit" className={`${BOTON_PRINCIPAL} w-full`}>Abrir caja</button>}>
          <form id="abrir-caja" onSubmit={abrirCaja} className="space-y-2">
            <label className="block text-nota">Base inicial en efectivo
              <input inputMode="numeric" autoFocus value={montoInicial} onChange={(e) => setMontoInicial(e.target.value.replace(/\D/g, ''))} className="mt-1 h-12 w-full rounded-control px-3 text-titular bg-superficie ring-1 ring-linea-control ring-inset" placeholder="0" />
            </label>
            {errorTurno && <p role="alert" className="text-apoyo text-peligro">{errorTurno}</p>}
          </form>
        </ModalBase>
      )}
    </EstacionShell>
  );
}

function MovilCarrito({ total, cantidad, children }: { total: number; cantidad: number; children: React.ReactNode }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <div className="md:hidden">
      {cantidad > 0 && !abierto && (
        <button
          type="button"
          onClick={() => setAbierto(true)}
          className="presionable fixed inset-x-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-30 flex min-h-14 items-center justify-between rounded-control bg-accion px-5 text-titular text-sobre-accion shadow-flota"
        >
          <span>
            Ver pedido · {cantidad} {cantidad === 1 ? 'producto' : 'productos'}
          </span>
          <span className="tabular-nums">{formatPrecio(total)}</span>
        </button>
      )}
      {abierto && (
        <div role="dialog" aria-modal="true" aria-label="Pedido activo" className="fixed inset-0 z-50 flex flex-col bg-superficie">
          <button type="button" onClick={() => setAbierto(false)} className="flex min-h-[61px] items-center gap-2 px-4 text-titular">
            <Icono nombre="atras" tamano={22} /> Seguir agregando
          </button>
          <div className="relative min-h-0 flex-1"><div className="absolute inset-0">{children}</div></div>
        </div>
      )}
    </div>
  );
}
