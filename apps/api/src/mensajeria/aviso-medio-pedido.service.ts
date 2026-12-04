import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { errorDeBase } from '../common/error-de-base';
import { PedidosConsultasService } from '../pedidos/pedidos-consultas.service';
import { PushService } from '../push/push.service';
import { SupabaseService } from '../supabase/supabase.service';
import { AvisoEquipoService } from './aviso-equipo.service';
import {
  COLUMNAS_MEDIO_PEDIDO,
  hayQueAvisar,
  minutosCallado,
  motivoMedioPedido,
  pushMedioPedido,
  tocaAvisarMedioPedido,
  ventanaMedioPedido,
  type CandidataMedioPedido,
} from './aviso-medio-pedido';
import { FILTRO_CON_PEDIDO_EMPEZADO } from './conversaciones-reglas';

// Quien ya pidió en este plazo terminó su pedido: el carrito puede quedar
// guardado en la conversación después de confirmar.
const HORAS_PEDIDO_RECIENTE = 3;

/** Avisa al equipo de los chats de anuncio a medio pedido (ver aviso-medio-pedido.ts). */
@Injectable()
export class AvisoMedioPedidoService {
  private readonly logger = new Logger(AvisoMedioPedidoService.name);
  private ejecutando = false;

  constructor(
    private readonly supabase: SupabaseService,
    private readonly avisoEquipo: AvisoEquipoService,
    private readonly push: PushService,
    private readonly pedidos: PedidosConsultasService,
  ) {}

  @Cron('*/5 * * * *', { name: 'aviso-medio-pedido' })
  async ejecutar(ahora: Date = new Date()): Promise<void> {
    if (this.ejecutando || !tocaAvisarMedioPedido(ahora)) return;
    this.ejecutando = true;
    try {
      const candidatas = (await this.candidatas(ahora)).filter((c) =>
        hayQueAvisar(c, ahora),
      );
      for (const c of candidatas) {
        await this.revisar(c, ahora).catch((err: unknown) =>
          this.logger.error(
            `No se pudo avisar del pedido a medias ${c.id}: ${err instanceof Error ? err.message : String(err)}`,
          ),
        );
      }
    } finally {
      this.ejecutando = false;
    }
  }

  private async revisar(c: CandidataMedioPedido, ahora: Date): Promise<void> {
    // Se marca primero: un solo aviso por pedido aunque falle el envío.
    await this.marcar(c.id, ahora);
    if (await this.yaPidio(c)) return;
    const minutos = minutosCallado(c, ahora);
    this.avisoEquipo.notificar({
      canal: c.canal,
      identificadorExterno: c.identificador_externo,
      telefono: c.telefono,
      conversacionId: c.id,
      motivo: motivoMedioPedido(minutos),
    });
    this.push.avisar(pushMedioPedido(c, minutos));
    this.logger.warn(
      `Chat de anuncio a medio pedido, se avisó al equipo — canal=${c.canal} id=${c.identificador_externo}`,
    );
  }

  private async yaPidio(c: CandidataMedioPedido): Promise<boolean> {
    const enCurso = await this.pedidos.pedidoEnCursoDeConversacion(
      c.id,
      HORAS_PEDIDO_RECIENTE,
    );
    if (enCurso) return true;
    const telefono =
      c.canal === 'whatsapp' ? c.identificador_externo : c.telefono;
    if (!telefono) return false;
    return this.pedidos.tienePedidoReciente(telefono, HORAS_PEDIDO_RECIENTE);
  }

  private async candidatas(ahora: Date): Promise<CandidataMedioPedido[]> {
    const { desde, hasta } = ventanaMedioPedido(ahora);
    const { data, error } = await this.supabase
      .getClient()
      .from('conversaciones_bot')
      .select(COLUMNAS_MEDIO_PEDIDO)
      .eq('estado', 'bot')
      .gte('ultima_interaccion', desde)
      .lte('ultima_interaccion', hasta)
      .or(FILTRO_CON_PEDIDO_EMPEZADO)
      .returns<CandidataMedioPedido[]>();
    if (error) throw errorDeBase(error);
    return data ?? [];
  }

  private async marcar(conversacionId: string, ahora: Date): Promise<void> {
    const { error } = await this.supabase
      .getClient()
      .from('conversaciones_bot')
      .update({ aviso_medio_pedido_en: ahora.toISOString() })
      .eq('id', conversacionId);
    if (error) throw errorDeBase(error);
  }
}
