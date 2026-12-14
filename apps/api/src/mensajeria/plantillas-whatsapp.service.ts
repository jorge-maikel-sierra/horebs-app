import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { errorDeBase } from '../common/error-de-base';
import { SupabaseService } from '../supabase/supabase.service';
import { waId } from './avisos-pedido';
import { ConversacionesService } from './conversaciones.service';
import { MetaGraphService } from './meta-graph.service';
import {
  construirEstados,
  cuerpoPlantilla,
  definicion,
  diaLocal,
  motivoPorDefecto,
  MS_DIA,
  necesitaProducto,
  planificarEnvios,
  productoPrincipal,
  type ClienteHistorial,
  type EnvioPlanificado,
  type EstadoContacto,
  type PedidoHistorial,
} from './plantillas-whatsapp';

const CLAVE_ACTIVAS = 'plantillas_whatsapp_activas';
const CLAVE_AUDIENCIA = 'plantillas_whatsapp_audiencia';
const CLAVE_MAX_DIA = 'plantillas_whatsapp_max_dia';
const CLAVE_MOTIVO = 'plantillas_whatsapp_motivo';
const MAX_DIA_DEFECTO = 200;
const PAGINA = 1000;
const PAUSA_ENTRE_ENVIOS_MS = 300;
const LARGO_ERROR = 500;
const DIGITOS_VISIBLES = 4;
const DIAS_HISTORIAL_ENVIOS = 30;
const DUPLICADO = '23505';

interface ConfiguracionPlantillas {
  activas: boolean;
  audiencia: 'bot' | 'todos';
  maxDia: number;
  motivo: string | null;
}

interface Pagina<T> {
  data: T[] | null;
  error: { message: string } | null;
}

interface FilaPedido {
  id: string;
  created_at: string;
  cliente_id: string | null;
  recompra_enviada_en: string | null;
  clientes: { nombre: string | null; telefono: string | null } | null;
}

interface FilaConversacionBot {
  identificador_externo: string;
  ultima_interaccion: string | null;
}

interface FilaEnvioBd {
  telefono: string;
  clave: string;
  plantilla: string;
  enviado_en: string;
}

interface FilaItem {
  pedido_id: string;
  subtotal: number;
  variantes_producto: {
    nombre: string | null;
    productos: { nombre: string | null } | null;
  } | null;
}

/** Trae todas las filas de una consulta, de a 1.000 (el tope de Supabase). */
async function todas<T>(
  consulta: (desde: number, hasta: number) => PromiseLike<Pagina<T>>,
): Promise<T[]> {
  const filas: T[] = [];
  for (let desde = 0; ; desde += PAGINA) {
    const { data, error } = await consulta(desde, desde + PAGINA - 1);
    if (error) throw errorDeBase(error);
    filas.push(...(data ?? []));
    if (!data || data.length < PAGINA) return filas;
  }
}

function telefonoWa(telefono: string | null | undefined): string | null {
  if (!telefono) return null;
  const id = waId(telefono);
  return /^57\d{10}$/.test(id) ? id : null;
}

function agruparPorCliente(pedidos: FilaPedido[]): ClienteHistorial[] {
  const porCliente = new Map<string, ClienteHistorial>();
  for (const p of pedidos) {
    const telefono = telefonoWa(p.clientes?.telefono);
    if (!p.cliente_id || !telefono) continue;
    const cliente = porCliente.get(p.cliente_id) ?? {
      clienteId: p.cliente_id,
      nombre: p.clientes?.nombre ?? null,
      telefono,
      pedidos: [],
    };
    cliente.pedidos.push({
      id: p.id,
      fecha: new Date(p.created_at),
      recompraEnviada: p.recompra_enviada_en !== null,
    });
    porCliente.set(p.cliente_id, cliente);
  }
  return [...porCliente.values()];
}

/**
 * Envío automático de las plantillas aprobadas de WhatsApp: reseña al día
 * siguiente del primer pedido, recompra a los 10 días (o el día y la hora en
 * que el cliente suele pedir, si tiene costumbre), dormido a los 30,
 * último mensaje a los 60, difusión de los viernes y fechas especiales.
 * Arranca apagado: se enciende con la clave plantillas_whatsapp_activas.
 */
@Injectable()
export class PlantillasWhatsappService {
  private readonly logger = new Logger(PlantillasWhatsappService.name);

  constructor(
    private readonly supabase: SupabaseService,
    private readonly metaGraph: MetaGraphService,
    private readonly conversaciones: ConversacionesService,
  ) {}

  @Cron('*/15 9-20 * * *', {
    name: 'plantillas-whatsapp',
    timeZone: 'America/Bogota',
  })
  async correr(): Promise<void> {
    try {
      await this.enviarPendientes(new Date());
    } catch (err) {
      this.logger.error(
        `Error en el envío de plantillas: ${(err as Error).message}`,
      );
    }
  }

  async enviarPendientes(ahora: Date): Promise<number> {
    const config = await this.configuracion();
    if (!config.activas) return 0;
    const [clientes, estados, enviadosHoy] = await Promise.all([
      this.historialClientes(ahora),
      this.estadosContacto(ahora),
      this.enviadosHoy(ahora),
    ]);
    const plan = planificarEnvios(clientes, estados, ahora, {
      audiencia: config.audiencia,
      motivo: config.motivo ?? motivoPorDefecto(ahora),
    });
    const cupo = Math.max(0, config.maxDia - enviadosHoy);
    let enviados = 0;
    for (const envio of plan.slice(0, cupo)) {
      if (await this.enviar(envio)) enviados++;
      await new Promise((r) => setTimeout(r, PAUSA_ENTRE_ENVIOS_MS));
    }
    if (plan.length > 0) {
      this.logger.log(
        `Plantillas: ${enviados} enviadas de ${plan.length} planificadas (cupo ${cupo}).`,
      );
    }
    return enviados;
  }

  /** Para envíos que no salen del plan diario (la reactivación del histórico). */
  enviarSuelto(envio: EnvioPlanificado): Promise<boolean> {
    return this.enviar(envio);
  }

  /** Reserva la clave (evita duplicados entre corridas) y manda. */
  private async enviar(envio: EnvioPlanificado): Promise<boolean> {
    const db = this.supabase.getClient();
    const nombre = definicion(envio.tipo).nombre;
    const { data: reserva, error } = await db
      .from('envios_plantilla')
      .insert({
        clave: envio.clave,
        plantilla: nombre,
        telefono: envio.telefono,
        cliente_id: envio.clienteId,
      })
      .select('id')
      .maybeSingle<{ id: string }>();
    if (error) {
      if ((error as { code?: string }).code === DUPLICADO) return false;
      throw errorDeBase(error);
    }
    if (!reserva) return false;
    try {
      const mensajeId = await this.metaGraph.enviarPlantilla(
        envio.telefono,
        cuerpoPlantilla(envio.tipo, envio.parametros),
      );
      await db
        .from('envios_plantilla')
        .update({ estado: 'enviado', mensaje_id: mensajeId })
        .eq('id', reserva.id);
      await this.registrarEnConversacion(envio, nombre);
      return true;
    } catch (err) {
      const mensaje = (err as Error).message;
      await db
        .from('envios_plantilla')
        .update({ estado: 'error', error: mensaje.slice(0, LARGO_ERROR) })
        .eq('id', reserva.id);
      this.logger.warn(
        `No se pudo mandar ${nombre} a …${envio.telefono.slice(-DIGITOS_VISIBLES)}: ${mensaje}`,
      );
      return false;
    }
  }

  private async registrarEnConversacion(
    envio: EnvioPlanificado,
    nombre: string,
  ): Promise<void> {
    const ventana = await this.conversaciones
      .obtenerVentana('whatsapp', envio.telefono)
      .catch(() => null);
    if (!ventana) return;
    await this.conversaciones
      .registrarMensaje(
        ventana.conversacionId,
        'saliente_bot',
        `[Plantilla ${nombre}] ${envio.parametros.join(' · ')}`,
      )
      .catch(() => undefined);
  }

  private async configuracion(): Promise<ConfiguracionPlantillas> {
    const { data, error } = await this.supabase
      .getClient()
      .from('configuracion')
      .select('clave, valor')
      .in('clave', [
        CLAVE_ACTIVAS,
        CLAVE_AUDIENCIA,
        CLAVE_MAX_DIA,
        CLAVE_MOTIVO,
      ])
      .returns<{ clave: string; valor: string | null }[]>();
    if (error) throw errorDeBase(error);
    const filas = new Map((data ?? []).map((f) => [f.clave, f.valor?.trim()]));
    const maxDia = Number(filas.get(CLAVE_MAX_DIA));
    return {
      activas: filas.get(CLAVE_ACTIVAS) === 'true',
      audiencia: filas.get(CLAVE_AUDIENCIA) === 'todos' ? 'todos' : 'bot',
      maxDia: Number.isFinite(maxDia) && maxDia > 0 ? maxDia : MAX_DIA_DEFECTO,
      motivo: filas.get(CLAVE_MOTIVO) || null,
    };
  }

  /** Pedidos por cliente (sin cancelados), con el producto del último pedido. */
  private async historialClientes(ahora: Date): Promise<ClienteHistorial[]> {
    const db = this.supabase.getClient();
    const pedidos = await todas<FilaPedido>((desde, hasta) =>
      db
        .from('pedidos')
        .select(
          'id, created_at, cliente_id, recompra_enviada_en, clientes(nombre, telefono)',
        )
        .neq('estado', 'cancelado')
        .not('cliente_id', 'is', null)
        .order('created_at', { ascending: true })
        .range(desde, hasta)
        .returns<FilaPedido[]>(),
    );
    const clientes = agruparPorCliente(pedidos);
    const hoy = diaLocal(ahora);
    const conRecompra = clientes
      .filter((c) => necesitaProducto(c, hoy))
      .map((c) => c.pedidos[c.pedidos.length - 1]);
    await this.completarProductos(conRecompra);
    return clientes;
  }

  /** Solo hace falta para las recompras (día 10 y por costumbre): el producto del último pedido. */
  private async completarProductos(pedidos: PedidoHistorial[]): Promise<void> {
    if (pedidos.length === 0) return;
    const { data, error } = await this.supabase
      .getClient()
      .from('items_pedido')
      .select(
        'pedido_id, subtotal, variantes_producto!items_pedido_variante_id_fkey(nombre, productos(nombre))',
      )
      .in(
        'pedido_id',
        pedidos.map((p) => p.id),
      )
      .returns<FilaItem[]>();
    if (error) throw errorDeBase(error);
    for (const pedido of pedidos) {
      pedido.producto = productoPrincipal(
        (data ?? [])
          .filter((i) => i.pedido_id === pedido.id)
          .map((i) => ({
            subtotal: Number(i.subtotal),
            producto: i.variantes_producto?.productos?.nombre ?? null,
            variante: i.variantes_producto?.nombre ?? null,
          })),
      );
    }
  }

  private async estadosContacto(
    ahora: Date,
  ): Promise<Map<string, EstadoContacto>> {
    const desdeEnvios = new Date(
      ahora.getTime() - DIAS_HISTORIAL_ENVIOS * MS_DIA,
    ).toISOString();
    const [conversaciones, bajas, envios] = await Promise.all([
      this.conversacionesWhatsapp(),
      this.bajas(),
      this.enviosDesde(desdeEnvios),
    ]);
    return construirEstados(
      conversaciones.map((c) => ({
        telefono: telefonoWa(c.identificador_externo),
        ultimaInteraccion: c.ultima_interaccion
          ? new Date(c.ultima_interaccion)
          : null,
      })),
      bajas.flatMap((b) => telefonoWa(b.telefono) ?? []),
      envios.map((e) => ({ ...e, fecha: new Date(e.enviado_en) })),
    );
  }

  private conversacionesWhatsapp(): Promise<FilaConversacionBot[]> {
    const db = this.supabase.getClient();
    return todas<FilaConversacionBot>((desde, hasta) =>
      db
        .from('conversaciones_bot')
        .select('identificador_externo, ultima_interaccion')
        .eq('canal', 'whatsapp')
        .range(desde, hasta)
        .returns<FilaConversacionBot[]>(),
    );
  }

  private bajas(): Promise<{ telefono: string }[]> {
    const db = this.supabase.getClient();
    return todas<{ telefono: string }>((desde, hasta) =>
      db
        .from('contactos_sin_promociones')
        .select('telefono')
        .range(desde, hasta)
        .returns<{ telefono: string }[]>(),
    );
  }

  private enviosDesde(desdeIso: string): Promise<FilaEnvioBd[]> {
    const db = this.supabase.getClient();
    return todas<FilaEnvioBd>((desde, hasta) =>
      db
        .from('envios_plantilla')
        .select('telefono, clave, plantilla, enviado_en')
        .in('estado', ['reservado', 'enviado'])
        .gte('enviado_en', desdeIso)
        .range(desde, hasta)
        .returns<FilaEnvioBd[]>(),
    );
  }

  private async enviadosHoy(ahora: Date): Promise<number> {
    const inicio = new Date(`${diaLocal(ahora)}T00:00:00-05:00`).toISOString();
    const { count, error } = await this.supabase
      .getClient()
      .from('envios_plantilla')
      .select('id', { count: 'exact', head: true })
      .gte('enviado_en', inicio);
    if (error) throw errorDeBase(error);
    return count ?? 0;
  }
}
