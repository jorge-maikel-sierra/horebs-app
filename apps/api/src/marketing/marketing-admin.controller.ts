import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { FechaPipe } from '../common/pipes/fecha.pipe';
import { MarketingService } from './marketing.service';
import type { MetricasMarketingDto } from './marketing.tipos';

@Controller('admin/marketing')
@UseGuards(RolesGuard)
export class MarketingAdminController {
  constructor(private readonly marketing: MarketingService) {}

  /** `?desde=&hasta=` (AAAA-MM-DD); por defecto, los últimos 7 días. */
  @Get('metricas')
  @Roles('admin')
  metricas(
    @Query('desde', new FechaPipe('desde')) desde?: string,
    @Query('hasta', new FechaPipe('hasta')) hasta?: string,
  ): Promise<MetricasMarketingDto> {
    return this.marketing.metricas(desde, hasta);
  }
}
