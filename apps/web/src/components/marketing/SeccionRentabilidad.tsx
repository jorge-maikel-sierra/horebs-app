import TiraMetricas from '@/components/marketing/TiraMetricas';
import {
  indicadoresRetorno,
  indicadoresUnitarios,
  type EconomiaPublicidad,
} from '@/lib/marketing-indicadores';
import type { MetricasMarketingDto } from '@/lib/marketing-metricas.tipos';

export default function SeccionRentabilidad({
  economia,
  metricas,
}: {
  economia: EconomiaPublicidad;
  metricas: MetricasMarketingDto;
}) {
  return (
    <div className="mt-5 space-y-6">
      <TiraMetricas
        titulo="¿La publicidad se paga?"
        descripcion="MER y ROAS miran ventas; POAS y ROI, utilidad."
        metricas={indicadoresRetorno(economia)}
      />
      <TiraMetricas
        titulo="Cuánto vale un cliente y cuánto se puede pagar por él"
        descripcion="El margen sale de los pedidos del período y de los costos vigentes."
        metricas={indicadoresUnitarios(economia, metricas)}
      />
    </div>
  );
}
