import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { ValidarBodyPipe } from '../common/pipes/validar-body.pipe';
import { ComboAdminService, type ComboDto } from './combo-admin.service';
import { ESQUEMA_ACTIVO_COMBO } from './esquemas';

// admin y empleado: quien está en caja es quien ve que la cocina no da abasto.
@Controller('admin/combo')
@UseGuards(RolesGuard)
export class ComboAdminController {
  constructor(private readonly combo: ComboAdminService) {}

  @Get()
  @Roles('admin', 'empleado')
  obtener(): Promise<ComboDto> {
    return this.combo.obtener();
  }

  @Patch()
  @Roles('admin', 'empleado')
  cambiarActivo(
    @Body(new ValidarBodyPipe(ESQUEMA_ACTIVO_COMBO)) body: { activo: boolean },
  ): Promise<ComboDto> {
    return this.combo.cambiarActivo(body.activo);
  }
}
