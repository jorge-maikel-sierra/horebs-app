import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { UuidPipe } from '../common/pipes/uuid.pipe';
import { ValidarBodyPipe } from '../common/pipes/validar-body.pipe';
import {
  ESQUEMA_ACTIVO_CORREO_DOMICILIARIO,
  ESQUEMA_CORREO_DOMICILIARIO,
} from './esquemas';
import {
  CorreosDomiciliariosService,
  type CorreoDomiciliarioDto,
  type CrearCorreoDomiciliarioInput,
} from './correos-domiciliarios.service';

@Controller('admin/correos-domiciliarios')
@UseGuards(RolesGuard)
export class CorreosDomiciliariosController {
  constructor(private readonly correos: CorreosDomiciliariosService) {}

  // La caja (empleado) necesita la lista para asignar el domicilio: con solo
  // admin el panel de domicilios recibía 403 y el selector quedaba vacío.
  @Get()
  @Roles('admin', 'empleado')
  listar(): Promise<CorreoDomiciliarioDto[]> {
    return this.correos.listar();
  }

  @Post()
  @Roles('admin')
  crear(
    @Body(new ValidarBodyPipe(ESQUEMA_CORREO_DOMICILIARIO))
    body: CrearCorreoDomiciliarioInput,
  ): Promise<CorreoDomiciliarioDto> {
    return this.correos.crear(body);
  }

  @Patch(':id')
  @Roles('admin')
  cambiarActivo(
    @Param('id', UuidPipe) id: string,
    @Body(new ValidarBodyPipe(ESQUEMA_ACTIVO_CORREO_DOMICILIARIO))
    body: { activo: boolean },
  ): Promise<CorreoDomiciliarioDto> {
    return this.correos.cambiarActivo(id, body.activo);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles('admin')
  eliminar(@Param('id', UuidPipe) id: string): Promise<void> {
    return this.correos.eliminar(id);
  }
}
