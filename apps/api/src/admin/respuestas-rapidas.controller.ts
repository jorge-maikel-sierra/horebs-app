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
import { ESQUEMA_RESPUESTA_RAPIDA } from './esquemas';
import {
  RespuestasRapidasService,
  type RespuestaRapidaDto,
  type RespuestaRapidaInput,
} from './respuestas-rapidas.service';

@Controller('admin/respuestas-rapidas')
@UseGuards(RolesGuard)
export class RespuestasRapidasController {
  constructor(private readonly respuestas: RespuestasRapidasService) {}

  @Get()
  @Roles('admin', 'empleado')
  listar(): Promise<RespuestaRapidaDto[]> {
    return this.respuestas.listar();
  }

  @Post()
  @Roles('admin', 'empleado')
  crear(
    @Body(new ValidarBodyPipe(ESQUEMA_RESPUESTA_RAPIDA))
    body: RespuestaRapidaInput,
  ): Promise<RespuestaRapidaDto> {
    return this.respuestas.crear(body);
  }

  @Patch(':id')
  @Roles('admin', 'empleado')
  editar(
    @Param('id', UuidPipe) id: string,
    @Body(new ValidarBodyPipe(ESQUEMA_RESPUESTA_RAPIDA))
    body: RespuestaRapidaInput,
  ): Promise<RespuestaRapidaDto> {
    return this.respuestas.editar(id, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles('admin', 'empleado')
  eliminar(@Param('id', UuidPipe) id: string): Promise<void> {
    return this.respuestas.eliminar(id);
  }
}
