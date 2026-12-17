import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { errorDeBase } from '../common/error-de-base';
import { SupabaseService } from '../supabase/supabase.service';
import { AvisoEquipoService } from './aviso-equipo.service';
import { calidadPermiteEnviar, textoPausaCalidad } from './calidad-numero';
import { diaLocal } from './fechas-bogota';
import { motivoPorDefecto, primerNombre } from './plantillas-textos';
import { PlantillasWhatsappService } from './plantillas-whatsapp.service';
import {
  claveEnvioReactivacion as claveEnvio,
  ReactivacionDatosService,
  todas,
  type FilaEnvioReactivacion,
} from './reactivacion-datos.service';
import {
  clasificar,
  ESTADOS_ABIERTOS,
  pedidoTrasEnvio,
  resumir,
  telefono10,
  type EstadoReactivacion,
  type FilaReactivacion,
  type PedidoTelefono,
  type ResumenReactivacionDto,
} from './reactivacion';

const TABLA = 'reactivacion_historico';
const CLAVES = {
  activa: 'reactivacion_activa',
  maxDia: 'reactivacion_max_dia',
  dias: 'reactivacion_dias_sin_respuesta',
  motivo: 'plantillas_whatsapp_motivo',
} as const;
const MAX_DIA_DEFECTO = 50;
const DIAS_DEFECTO = 7;
const PAUSA_ENTRE_ENVIOS_MS = 300;

interface ConfigReactivacion {
  activa: boolean;
  maxDia: number;
  dias: number;
  motivo: string | null;
}

interface ContextoClasificacion {
  pedidos: PedidoTelefono[];
  envios: Map<string, FilaEnvioReactivacion>;
  bajas: Set<string>;
  interacciones: Map<string, number>;
}

/**
 * Manda la oferta del mes a los clientes del sitio viejo que no han vuelto,
 * por tandas (los más fieles primero), y cada día reclasifica a los ya
 * enviados: pidió, respondió, número que ya no tiene WhatsApp, o sin
 * respuesta tras `reactivacion_dias_sin_respuesta` días. Arranca apagado.
 */
@Injectable()
export class ReactivacionService {
  private readonly logger = new Logger(ReactivacionService.name);

  constructor(
    private readonly supabase: SupabaseService,
    private readonly plantillas: PlantillasWhatsappService,
    private readonly datos: ReactivacionDatosService,
    private readonly avisos: AvisoEquipoService,
  ) {}

  /** 6:00 p. m.: la franja de 6 a 7 p. m. es cuando más piden (Jorge, 16 dic 2026). */
  @Cron('0 18 * * *', { name: 'reactivacion', timeZone: 'America/Bogota' })
  async correr(): Promise<void> {
    try {
      const ahora = new Date();
      const config = await this.configuracion();
      await this.clasificarEnviados(ahora, config.dias);
      if (config.activa && (await this.numeroSano())) {
        await this.enviarTanda(ahora, config);
      }
    } catch (err) {
      this.logger.error(`Error en la reactivación: ${(err as Error).message}`);
    }
  }

  /**
   * Antes de cada tanda: si la calidad del número bajó de verde, apaga la
   * reactivación y avisa al equipo. Si no se pudo leer, solo salta la tanda.
   */
  async numeroSano(): Promise<boolean> {
    const calidad = await this.datos.calidadNumero();
    if (calidad === null) {
      this.logger.warn('Reactivación: no se pudo leer la calidad del número.');
      return false;
    }
    if (calidadPermiteEnviar(calidad)) return true;
    const { error } = await this.supabase
      .getClient()
      .from('configuracion')
      .update({ valor: 'false' })
      .eq('clave', CLAVES.activa);
    if (error) throw errorDeBase(error);
    const texto = textoPausaCalidad(calidad);
    this.logger.warn(texto);
    this.avisos.notificarTexto({
      asunto: 'Reactivación pausada por la calidad del número',
      texto,
      html: `<p>${texto}</p>`,
    });
    return false;
  }

  async resumen(): Promise<ResumenReactivacionDto> {
    const db = this.supabase.getClient();
    const [config, filas] = await Promise.all([
      this.configuracion(),
      todas<{ estado: EstadoReactivacion; pedido_id: string | null }>(
        (desde, hasta) =>
          db
            .from(TABLA)
            .select('estado, pedido_id')
            .order('telefono')
            .range(desde, hasta),
      ),
    ]);
    const ventas = await this.datos.ventasDe(
      filas.flatMap((f) => f.pedido_id ?? []),
    );
    return resumir(
      filas.map((f) => f.estado),
      ventas,
      config,
    );
  }

  async enviarTanda(ahora: Date, config: ConfigReactivacion): Promise<number> {
    const cupo = Math.max(0, config.maxDia - (await this.enviadosHoy(ahora)));
    if (cupo === 0) return 0;
    const [candidatos, pedidos] = await Promise.all([
      this.pendientes(cupo),
      this.datos.pedidosConTelefono(),
    ]);
    const bajas = await this.datos.bajas(candidatos.map((c) => c.telefono));
    const conPedido = new Set(pedidos.map((p) => p.telefono10));
    const motivo = config.motivo ?? motivoPorDefecto(ahora);
    let enviados = 0;
    for (const c of candidatos) {
      if (bajas.has(c.telefono)) {
        await this.actualizar(c.telefono, { estado: 'baja' });
      } else if (conPedido.has(telefono10(c.telefono))) {
        await this.actualizar(c.telefono, { estado: 'ya_volvio' });
      } else if (await this.enviar(c, motivo, ahora)) {
        enviados++;
      }
    }
    this.logger.log(`Reactivación: ${enviados} enviados (cupo ${cupo}).`);
    return enviados;
  }

  private async enviar(
    fila: FilaReactivacion,
    motivo: string,
    ahora: Date,
  ): Promise<boolean> {
    const ok = await this.plantillas.enviarSuelto({
      clave: claveEnvio(fila.telefono),
      // La plantilla aprobada del cliente dormido, con la oferta del mes.
      tipo: 'dormido_dia30',
      clienteId: null,
      telefono: fila.telefono,
      parametros: [primerNombre(fila.nombre), motivo],
    });
    await this.actualizar(fila.telefono, {
      estado: ok ? 'enviado' : 'error',
      enviado_en: ahora.toISOString(),
    });
    await new Promise((r) => setTimeout(r, PAUSA_ENTRE_ENVIOS_MS));
    return ok;
  }

  async clasificarEnviados(ahora: Date, dias: number): Promise<number> {
    const abiertos = await this.abiertos();
    if (abiertos.length === 0) return 0;
    const telefonos = abiertos.map((f) => f.telefono);
    const [pedidos, envios, bajas, interacciones] = await Promise.all([
      this.datos.pedidosConTelefono(),
      this.datos.envios(telefonos),
      this.datos.bajas(telefonos),
      this.datos.interacciones(telefonos),
    ]);
    const contexto = { pedidos, envios, bajas, interacciones };
    let cambios = 0;
    for (const fila of abiertos) {
      if (await this.reclasificar(fila, contexto, ahora, dias)) cambios++;
    }
    return cambios;
  }

  private async reclasificar(
    fila: FilaReactivacion,
    ctx: ContextoClasificacion,
    ahora: Date,
    dias: number,
  ): Promise<boolean> {
    if (!fila.enviado_en) return false;
    const envio = ctx.envios.get(claveEnvio(fila.telefono));
    const ultima = ctx.interacciones.get(fila.telefono) ?? 0;
    const pedidoId = pedidoTrasEnvio(
      ctx.pedidos,
      fila.telefono,
      fila.enviado_en,
      dias,
    );
    const estado = clasificar(
      fila,
      {
        pedidoId,
        respondio: ultima > Date.parse(fila.enviado_en),
        baja: ctx.bajas.has(fila.telefono),
        leido: Boolean(envio?.leido_en),
        falloCodigo: envio?.fallo_codigo ?? null,
      },
      ahora,
      dias,
    );
    if (estado === fila.estado) return false;
    await this.actualizar(fila.telefono, { estado, pedido_id: pedidoId });
    return true;
  }

  private async actualizar(
    telefono: string,
    cambios: Record<string, unknown>,
  ): Promise<void> {
    const { error } = await this.supabase
      .getClient()
      .from(TABLA)
      .update({ ...cambios, actualizado_en: new Date().toISOString() })
      .eq('telefono', telefono);
    if (error) throw errorDeBase(error);
  }

  private async configuracion(): Promise<ConfigReactivacion> {
    const { data, error } = await this.supabase
      .getClient()
      .from('configuracion')
      .select('clave, valor')
      .in('clave', Object.values(CLAVES))
      .returns<{ clave: string; valor: string | null }[]>();
    if (error) throw errorDeBase(error);
    const valores = new Map(
      (data ?? []).map((f) => [f.clave, f.valor?.trim()]),
    );
    const maxDia = Number(valores.get(CLAVES.maxDia));
    const dias = Number(valores.get(CLAVES.dias));
    return {
      activa: valores.get(CLAVES.activa) === 'true',
      maxDia: maxDia > 0 ? maxDia : MAX_DIA_DEFECTO,
      dias: dias > 0 ? dias : DIAS_DEFECTO,
      motivo: valores.get(CLAVES.motivo) || null,
    };
  }

  private async pendientes(limite: number): Promise<FilaReactivacion[]> {
    const { data, error } = await this.supabase
      .getClient()
      .from(TABLA)
      .select('telefono, nombre, estado, enviado_en, pedido_id')
      .eq('estado', 'pendiente')
      .order('prioridad', { ascending: true })
      .order('ultimo_pedido_historico', { ascending: false })
      .limit(limite)
      .returns<FilaReactivacion[]>();
    if (error) throw errorDeBase(error);
    return data ?? [];
  }

  private abiertos(): Promise<FilaReactivacion[]> {
    const db = this.supabase.getClient();
    return todas<FilaReactivacion>((desde, hasta) =>
      db
        .from(TABLA)
        .select('telefono, nombre, estado, enviado_en, pedido_id')
        .in('estado', ESTADOS_ABIERTOS)
        .order('telefono')
        .range(desde, hasta)
        .returns<FilaReactivacion[]>(),
    );
  }

  private async enviadosHoy(ahora: Date): Promise<number> {
    const inicio = new Date(`${diaLocal(ahora)}T00:00:00-05:00`).toISOString();
    const { count, error } = await this.supabase
      .getClient()
      .from(TABLA)
      .select('telefono', { count: 'exact', head: true })
      .gte('enviado_en', inicio);
    if (error) throw errorDeBase(error);
    return count ?? 0;
  }
}
