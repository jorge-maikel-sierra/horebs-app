import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UuidPipe } from '../common/pipes/uuid.pipe';
import {
  HistorialPedidosService,
  type RegistroHistorialDto,
} from './historial-pedidos.service';

@Controller('admin/pedidos')
@UseGuards(RolesGuard)
export class HistorialPedidosController {
  constructor(private readonly historial: HistorialPedidosService) {}

  @Get(':id/historial')
  @Roles('admin', 'empleado')
  listar(@Param('id', UuidPipe) id: string): Promise<RegistroHistorialDto[]> {
    return this.historial.listar(id);
  }
}
