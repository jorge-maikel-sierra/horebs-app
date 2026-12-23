import { Body, Controller, Get, Param, Patch, UseGuards } from '@nestjs/common';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import type { UsuarioAutenticado } from '../auth/roles.guard';
import { UsuarioActual } from '../auth/usuario.decorator';
import { UuidPipe } from '../common/pipes/uuid.pipe';
import { ValidarBodyPipe } from '../common/pipes/validar-body.pipe';
import { ESQUEMA_ESTADO_REPARTO } from './esquemas';
import type { EstadoReparto, RepartoDto } from './repartos-reglas';
import { RepartosService } from './repartos.service';

/** Lo que ve y marca un domiciliario: solo los domicilios que le asignaron. */
@Controller('admin/repartos')
@UseGuards(RolesGuard)
export class RepartosController {
  constructor(private readonly repartos: RepartosService) {}

  @Get()
  @Roles('domiciliario')
  listar(@UsuarioActual() usuario: UsuarioAutenticado): Promise<RepartoDto[]> {
    return this.repartos.listar(usuario.id);
  }

  @Patch(':id')
  @Roles('domiciliario')
  cambiarEstado(
    @Param('id', UuidPipe) id: string,
    @Body(new ValidarBodyPipe(ESQUEMA_ESTADO_REPARTO))
    body: { estado: EstadoReparto },
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<RepartoDto> {
    return this.repartos.cambiarEstado(id, body.estado, usuario.id);
  }
}
