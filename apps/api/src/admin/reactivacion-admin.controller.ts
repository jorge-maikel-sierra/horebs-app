import { Controller, Get, UseGuards } from '@nestjs/common';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import type { ResumenReactivacionDto } from '../mensajeria/reactivacion';
import { ReactivacionService } from '../mensajeria/reactivacion.service';

/** Cómo va la reactivación de los clientes del sitio viejo que no han vuelto. */
@Controller('admin/reactivacion-historico')
@UseGuards(RolesGuard)
export class ReactivacionAdminController {
  constructor(private readonly reactivacion: ReactivacionService) {}

  @Get()
  @Roles('admin')
  resumen(): Promise<ResumenReactivacionDto> {
    return this.reactivacion.resumen();
  }
}
