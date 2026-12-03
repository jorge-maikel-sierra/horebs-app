import { Controller, Get, UseGuards } from '@nestjs/common';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { CocinaAdminService } from './cocina-admin.service';
import type { PedidoCocinaDto } from './cocina';

/** El cambio de estado va por `PATCH /admin/pedidos/:id`, igual que en Pedidos. */
@Controller('admin/cocina')
@UseGuards(RolesGuard)
export class CocinaAdminController {
  constructor(private readonly cocina: CocinaAdminService) {}

  @Get('pedidos')
  @Roles('admin', 'empleado')
  listar(): Promise<PedidoCocinaDto[]> {
    return this.cocina.listarPedidos();
  }
}
