import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UuidPipe } from '../common/pipes/uuid.pipe';
import { ValidarBodyPipe } from '../common/pipes/validar-body.pipe';
import { MesasAdminService, type MesaDto } from './mesas-admin.service';
import { ESQUEMA_MESA } from './esquemas';

const CAPACIDAD_DEFECTO = 4;

@Controller('admin/mesas')
@UseGuards(RolesGuard)
export class MesasAdminController {
  constructor(private readonly mesas: MesasAdminService) {}

  @Get()
  @Roles('admin', 'empleado', 'mesero')
  listar(): Promise<MesaDto[]> {
    return this.mesas.listar();
  }

  @Post()
  @Roles('admin')
  crear(
    @Body(new ValidarBodyPipe(ESQUEMA_MESA))
    body: {
      nombre: string;
      capacidad?: number;
    },
  ): Promise<MesaDto> {
    return this.mesas.crear(body.nombre, body.capacidad ?? CAPACIDAD_DEFECTO);
  }

  @Delete(':id')
  @Roles('admin')
  @HttpCode(HttpStatus.NO_CONTENT)
  quitar(@Param('id', UuidPipe) id: string): Promise<void> {
    return this.mesas.quitar(id);
  }
}
