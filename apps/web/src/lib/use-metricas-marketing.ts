'use client';

import { useRecurso } from '@/components/anuncios/use-recurso';
import type { MetricasMarketingDto } from '@/lib/marketing-metricas.tipos';

export function useMetricasMarketing(desde: string, hasta: string) {
  return useRecurso<MetricasMarketingDto>(
    desde && hasta ? `/admin/marketing/metricas?desde=${desde}&hasta=${hasta}` : null,
    'No se pudieron cargar las métricas del negocio.',
  );
}
