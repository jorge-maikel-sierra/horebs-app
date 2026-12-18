import { Controller, Get, Param, UseGuards } from '@nestjs/common';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { UuidPipe } from '../common/pipes/uuid.pipe';
import {
  EntregasChatService,
  type EntregaMensajeDto,
} from '../comunicaciones/entregas-chat.service';

@Controller('admin/seguimiento')
@UseGuards(RolesGuard)
export class EntregasChatController {
  constructor(private readonly entregas: EntregasChatService) {}

  /** Palomitas: estado de entrega de los mensajes que salieron en esta conversación. */
  @Get('conversaciones/:id/entregas')
  @Roles('admin', 'empleado')
  listarEntregas(
    @Param('id', UuidPipe) id: string,
  ): Promise<EntregaMensajeDto[]> {
    return this.entregas.consultar(id);
  }
}
