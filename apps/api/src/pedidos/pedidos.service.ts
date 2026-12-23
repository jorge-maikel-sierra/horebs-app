import { normalizarAtribucion, type ContextoHttp } from './atribucion-web';
import { Injectable, NotFoundException } from '@nestjs/common';
import type { SupabaseClient } from '@supabase/supabase-js';
import { SupabaseService } from '../supabase/supabase.service';
import { errorDeBase } from '../common/error-de-base';
import { InventarioService } from '../inventario/inventario.service';
import { PuntosService, type CanjeCalculado } from '../clientes/puntos.service';
import { elegirPromocion, promocionDePedido } from '../common/promocion';
import { calcularItems, type ItemCalculado } from './calcular-items';
import { normalizarTelefonoCO } from './normalizar-telefono';
import {
  armarPedidoDto,
  costoDomicilioDeCheckout,
  datosClienteUpsert,
  filasItemsPedido,
  itemsParaDescuento,
  mapPedido,
  payloadPedido,
} from './pedidos-reglas';
import {
  CLIENTE_PEDIDO_SELECT,
  PEDIDO_COMPLETO_SELECT,
  PEDIDO_CREADO_SELECT,
  type CanalPedido,
  type CrearPedidoInput,
  type CrearPedidoWhatsappInput,
  type DatosPedido,
  type FilaClientePedido,
  type FilaPedidoCompleto,
  type FilaPedidoCreado,
  type PedidoDto,
} from './pedidos.tipos';
import { AsignacionDomiciliarioService } from '../admin/asignacion-domiciliario.service';
import { validarDatosPedido } from './validar-pedido';

export type * from './pedidos.tipos';

const POSTGRES_UNIQUE_VIOLATION = '23505';
const SIN_CANJE: CanjeCalculado = { puntos: 0, descuento: 0 };

@Injectable()
export class PedidosService {
  constructor(
    private readonly supabase: SupabaseService,
    private readonly inventario: InventarioService,
    private readonly puntos: PuntosService,
    private readonly asignacion: AsignacionDomiciliarioService,
  ) {}

  async crear(
    input: CrearPedidoInput,
    http?: ContextoHttp,
  ): Promise<PedidoDto> {
    validarDatosPedido(input, 'web');
    return this.registrar(
      {
        ...input,
        // El checkout web no tiene mitad y mitad: un cliente no decide el stock.
        items: (Array.isArray(input.items) ? input.items : []).map((i) => ({
          variante_id: i?.variante_id,
          cantidad: i?.cantidad,
        })),
        atribucion_web: normalizarAtribucion(input.atribucion, http),
      },
      'web',
    );
  }

  /**
   * Mismo núcleo que el checkout web (precios desde la base, stock, puntos,
   * aviso de domicilio, idempotencia) — el pedido entra `pendiente` y el
   * equipo lo avanza desde /admin/pedidos.
   */
  async crearDesdeBot(
    input: CrearPedidoWhatsappInput,
    canal: CanalPedido = 'whatsapp',
  ): Promise<PedidoDto> {
    const datos = {
      ...input,
      cliente: {
        ...input.cliente,
        telefono: normalizarTelefonoCO(input.cliente.telefono),
      },
    };
    validarDatosPedido(datos, canal);
    return this.registrar(datos, canal);
  }

  crearDesdeWhatsapp(input: CrearPedidoWhatsappInput): Promise<PedidoDto> {
    return this.crearDesdeBot(input, 'whatsapp');
  }

  async obtener(id: string): Promise<PedidoDto> {
    const { data, error } = await this.supabase
      .getClient()
      .from('pedidos')
      .select(PEDIDO_COMPLETO_SELECT)
      .eq('id', id)
      .maybeSingle<FilaPedidoCompleto>();
    if (error) throw errorDeBase(error);
    if (!data) throw new NotFoundException('Pedido no encontrado.');
    return mapPedido(data);
  }

  private async registrar(
    input: DatosPedido,
    canal: CanalPedido,
  ): Promise<PedidoDto> {
    const client = this.supabase.getClient();
    const { itemsCalculados, costoDomicilio, promo, subtotal } =
      await this.calcularPrecios(client, input);

    const cliente = await this.guardarCliente(client, input.cliente, canal);
    const canje = await this.resolverCanje(
      canal,
      input.usar_puntos,
      cliente.id,
      subtotal,
    );
    const total = subtotal - canje.descuento;

    const pedido = await this.insertarPedido(
      client,
      payloadPedido(
        { ...input, notas: promo.notas },
        { clienteId: cliente.id, canal, costoDomicilio, total, canje },
      ),
      input.idempotency_key,
    );
    // El insert chocó contra el unique de idempotency_key: ya existe un
    // pedido de este mismo intento de checkout (reintento de red o doble
    // clic más rápido que el disabled del botón) — se devuelve ese en vez
    // de duplicarlo.
    if (!pedido) return this.obtenerPorIdempotencyKey(input.idempotency_key);

    await this.registrarItems(
      client,
      pedido.id,
      itemsCalculados,
      input.modalidad,
    );
    const puntosGanados = await this.moverPuntos(
      cliente.id,
      pedido.id,
      canje,
      total,
    );
    if (input.modalidad === 'domicilio') {
      this.asignacion.asignarSiHayUno(pedido.id);
    }

    return armarPedidoDto({
      pedido,
      cliente,
      items: itemsCalculados,
      canje,
      puntosGanados,
    });
  }

  private async registrarItems(
    client: SupabaseClient,
    pedidoId: string,
    items: ItemCalculado[],
    modalidad: string,
  ): Promise<void> {
    const { error } = await client
      .from('items_pedido')
      .insert(filasItemsPedido(pedidoId, items));
    if (error) throw errorDeBase(error);

    await this.inventario.descontarPorVentaSeguro(
      itemsParaDescuento(items),
      pedidoId,
      null,
      modalidad,
    );
  }

  /**
   * Upsert atómico por teléfono: evita la condición de carrera de un
   * select-then-insert cuando dos pedidos del mismo cliente llegan a la vez
   * (ej. doble click en "Confirmar pedido").
   */
  /** Precios desde la base, descuento de promo (solo pizzas) y domicilio. */
  private async calcularPrecios(
    client: SupabaseClient,
    input: DatosPedido,
  ): Promise<{
    itemsCalculados: ItemCalculado[];
    costoDomicilio: number;
    promo: ReturnType<typeof promocionDePedido>;
    subtotal: number;
  }> {
    const { itemsCalculados, total: subtotalItems } = await calcularItems(
      client,
      input.items,
    );
    const costoDomicilio = costoDomicilioDeCheckout(
      input.modalidad,
      itemsCalculados.some((i) => i.domicilio_incluido),
    );
    const promo = promocionDePedido(
      elegirPromocion(
        Boolean(input.aplicar_promocion),
        Boolean(input.oferta_seguimiento),
      ),
      itemsCalculados,
      input.notas,
    );
    const subtotal = subtotalItems - promo.descuento + costoDomicilio;
    return { itemsCalculados, costoDomicilio, promo, subtotal };
  }

  /**
   * El canje de puntos solo en canales con identidad: el bot (teléfono del
   * chat) y el POS. La web es pública y anónima, así que un pedido con el
   * teléfono de otra persona no puede gastar sus puntos — ver
   * docs/seguridad/auditoria-2026-11.md.
   */
  private async resolverCanje(
    canal: CanalPedido,
    usarPuntos: boolean | undefined,
    clienteId: string,
    subtotal: number,
  ): Promise<CanjeCalculado> {
    if (canal === 'web' || !usarPuntos) return SIN_CANJE;
    return this.puntos.calcularCanjeMaximo(clienteId, subtotal);
  }

  private async guardarCliente(
    client: SupabaseClient,
    cliente: DatosPedido['cliente'],
    canal: CanalPedido,
  ): Promise<FilaClientePedido> {
    // La web es pública y sin login: un pedido anónimo no puede pisar el
    // perfil de un cliente que ya existe (nombre, dirección, correo) solo con
    // poner su teléfono — ver docs/seguridad/auditoria-2026-11.md. En el bot y
    // el POS la identidad está acotada, así que ahí se mantiene el upsert.
    if (canal === 'web') return this.obtenerOCrearClienteWeb(client, cliente);
    const { data, error } = await client
      .from('clientes')
      .upsert(datosClienteUpsert(cliente), { onConflict: 'telefono' })
      .select(CLIENTE_PEDIDO_SELECT)
      .single<FilaClientePedido>();
    if (error) throw errorDeBase(error);
    return data;
  }

  /** Web: se crea el cliente si es nuevo; si ya existe, se usa tal cual. */
  private async obtenerOCrearClienteWeb(
    client: SupabaseClient,
    cliente: DatosPedido['cliente'],
  ): Promise<FilaClientePedido> {
    const existente = await this.buscarClientePorTelefono(
      client,
      cliente.telefono,
    );
    if (existente) return existente;
    const { data, error } = await client
      .from('clientes')
      .insert(datosClienteUpsert(cliente))
      .select(CLIENTE_PEDIDO_SELECT)
      .single<FilaClientePedido>();
    if (!error) return data;
    if (error.code !== POSTGRES_UNIQUE_VIOLATION) throw errorDeBase(error);
    // Carrera: otro pedido creó el mismo teléfono entre la búsqueda y el
    // insert. Se usa ese cliente, sin sobrescribirlo.
    const yaExiste = await this.buscarClientePorTelefono(
      client,
      cliente.telefono,
    );
    if (!yaExiste) throw errorDeBase(error);
    return yaExiste;
  }

  private async buscarClientePorTelefono(
    client: SupabaseClient,
    telefono: string,
  ): Promise<FilaClientePedido | null> {
    const { data, error } = await client
      .from('clientes')
      .select(CLIENTE_PEDIDO_SELECT)
      .eq('telefono', telefono)
      .maybeSingle<FilaClientePedido>();
    if (error) throw errorDeBase(error);
    return data ?? null;
  }

  /** `null` si el insert chocó contra la idempotency_key de un pedido ya creado. */
  private async insertarPedido(
    client: SupabaseClient,
    payload: Record<string, unknown>,
    idempotencyKey: string | undefined,
  ): Promise<FilaPedidoCreado | null> {
    const { data, error } = await client
      .from('pedidos')
      .insert(payload)
      .select(PEDIDO_CREADO_SELECT)
      .single<FilaPedidoCreado>();
    if (!error) return data;
    if (error.code === POSTGRES_UNIQUE_VIOLATION && idempotencyKey) return null;
    throw errorDeBase(error);
  }

  /**
   * Descuenta el canje y otorga los puntos ganados. Si el canje falla DESPUÉS
   * de crear el pedido, no se tumba la venta: se deja marcado para revisarlo.
   */
  private async moverPuntos(
    clienteId: string,
    pedidoId: string,
    canje: CanjeCalculado,
    total: number,
  ): Promise<number> {
    if (canje.puntos > 0) {
      try {
        await this.puntos.registrarCanje(clienteId, canje.puntos, pedidoId);
      } catch (err) {
        await this.puntos.marcarCanjePendiente(
          pedidoId,
          (err as Error).message,
        );
      }
    }
    return this.puntos.otorgarPuntosPorCompraSeguro(clienteId, total, pedidoId);
  }

  private async obtenerPorIdempotencyKey(
    idempotencyKey: string | undefined,
  ): Promise<PedidoDto> {
    const { data, error } = await this.supabase
      .getClient()
      .from('pedidos')
      .select('id')
      .eq('idempotency_key', idempotencyKey)
      .single<{ id: string }>();
    if (error) throw errorDeBase(error);
    return this.obtener(data.id);
  }
}
