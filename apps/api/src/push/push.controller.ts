import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Put,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import type { UsuarioAutenticado } from '../auth/roles.guard';
import { UsuarioActual } from '../auth/usuario.decorator';
import { ValidarBodyPipe } from '../common/pipes/validar-body.pipe';
import { ESQUEMA_BAJA_PUSH, ESQUEMA_SUSCRIPCION_PUSH } from './esquemas';
import { PushService } from './push.service';
import type { SuscripcionPushInput } from './push.tipos';

@Controller('admin/push')
@UseGuards(RolesGuard)
export class PushController {
  constructor(private readonly push: PushService) {}

  @Get('clave')
  @Roles('admin', 'empleado', 'domiciliario')
  clavePublica(): Promise<{ publica: string }> {
    return this.push.clavePublica();
  }

  @Put('suscripciones')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles('admin', 'empleado', 'domiciliario')
  suscribir(
    @Body(new ValidarBodyPipe(ESQUEMA_SUSCRIPCION_PUSH))
    body: SuscripcionPushInput,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<void> {
    return this.push.suscribir(body, usuario.id);
  }

  @Delete('suscripciones')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles('admin', 'empleado', 'domiciliario')
  quitar(
    @Body(new ValidarBodyPipe(ESQUEMA_BAJA_PUSH)) body: { endpoint: string },
  ): Promise<void> {
    return this.push.quitar(body.endpoint);
  }
}
