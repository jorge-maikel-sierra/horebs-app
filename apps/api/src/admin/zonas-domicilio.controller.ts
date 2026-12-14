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
import { ESQUEMA_ZONA_DOMICILIO } from './esquemas';
import {
  ZonasDomicilioService,
  type GuardarZonaInput,
  type SugerenciaDomicilioDto,
} from './zonas-domicilio.service';
import type { ZonaDomicilio } from './zonas-domicilio';

@Controller('admin/zonas-domicilio')
@UseGuards(RolesGuard)
export class ZonasDomicilioController {
  constructor(private readonly zonas: ZonasDomicilioService) {}

  @Get()
  @Roles('admin', 'empleado')
  listar(): Promise<ZonaDomicilio[]> {
    return this.zonas.listar();
  }

  // Pedidos sin domiciliario que salen bien juntos; la caja acepta o cambia.
  @Get('sugerencias')
  @Roles('admin', 'empleado')
  sugerencias(): Promise<SugerenciaDomicilioDto[]> {
    return this.zonas.sugerencias();
  }

  @Post()
  @Roles('admin')
  crear(
    @Body(new ValidarBodyPipe(ESQUEMA_ZONA_DOMICILIO)) body: GuardarZonaInput,
  ): Promise<ZonaDomicilio> {
    return this.zonas.crear(body);
  }

  @Patch(':id')
  @Roles('admin')
  editar(
    @Param('id', UuidPipe) id: string,
    @Body(new ValidarBodyPipe(ESQUEMA_ZONA_DOMICILIO)) body: GuardarZonaInput,
  ): Promise<ZonaDomicilio> {
    return this.zonas.editar(id, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles('admin')
  eliminar(@Param('id', UuidPipe) id: string): Promise<void> {
    return this.zonas.eliminar(id);
  }
}
