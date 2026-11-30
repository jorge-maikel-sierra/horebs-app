import { Injectable } from '@nestjs/common';
import { PuntosService } from '../clientes/puntos.service';
import { resolverRango } from '../informes/informes-fechas';
import { armarCicloVida } from './marketing-clientes';
import { MarketingDatosService } from './marketing-datos.service';
import { armarDemanda, armarEconomia } from './marketing-economia';
import { armarFidelidad, armarReputacion } from './marketing-reputacion';
import type { FidelidadDto, MetricasMarketingDto } from './marketing.tipos';

@Injectable()
export class MarketingService {
  constructor(
    private readonly datos: MarketingDatosService,
    private readonly puntos: PuntosService,
  ) {}

  async metricas(
    desdeInput?: string,
    hastaInput?: string,
  ): Promise<MetricasMarketingDto> {
    const { desde, hasta, desdeISO, hastaISO } = resolverRango(
      desdeInput,
      hastaInput,
    );
    const [historial, pedidos, resenas, fidelidad] = await Promise.all([
      this.datos.historial(),
      this.datos.pedidosDelRango(desdeISO, hastaISO),
      this.datos.resenas(),
      this.fidelidad(desdeISO, hastaISO),
    ]);
    const ventana = {
      inicio: Date.parse(desdeISO),
      // Un rango que incluye hoy se mide hasta ahora, no hasta medianoche.
      corte: Math.min(Date.parse(hastaISO), Date.now()),
    };
    const economia = armarEconomia(pedidos);
    return {
      desde,
      hasta,
      economia,
      ciclo_vida: armarCicloVida(historial, ventana),
      demanda: armarDemanda(historial, { desde, hasta }),
      reputacion: armarReputacion(resenas, {
        ...ventana,
        pedidos: economia.pedidos,
      }),
      fidelidad,
    };
  }

  private async fidelidad(inicio: string, fin: string): Promise<FidelidadDto> {
    const { puntosMinimoCanje } = await this.puntos.obtenerConfiguracion();
    const [movimientos, conSaldo] = await Promise.all([
      this.datos.movimientosPuntos(inicio, fin),
      this.datos.clientesConPuntos(puntosMinimoCanje),
    ]);
    return armarFidelidad(movimientos, {
      minimo_canje: puntosMinimoCanje,
      clientes_con_saldo_canjeable: conSaldo,
    });
  }
}
