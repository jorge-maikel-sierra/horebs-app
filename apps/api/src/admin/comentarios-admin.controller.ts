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
import { IdMetaPipe } from '../common/pipes/id-meta.pipe';
import { ValidarBodyPipe } from '../common/pipes/validar-body.pipe';
import { ComentariosInstagramService } from '../mensajeria/comentarios-instagram.service';
import type {
  PublicacionDto,
  ResultadoComentarioDto,
} from '../mensajeria/comentarios-instagram.tipos';
import {
  ESQUEMA_COMENTARIO_INSTAGRAM,
  ESQUEMA_OCULTAR_COMENTARIO,
} from './esquemas';

@Controller('admin/comentarios')
@UseGuards(RolesGuard)
export class ComentariosAdminController {
  constructor(private readonly comentarios: ComentariosInstagramService) {}

  @Get()
  @Roles('admin', 'empleado')
  listar(): Promise<PublicacionDto[]> {
    return this.comentarios.listarPublicaciones();
  }

  @Post('publicaciones/:id/comentarios')
  @Roles('admin', 'empleado')
  comentar(
    @Param('id', IdMetaPipe) id: string,
    @Body(new ValidarBodyPipe(ESQUEMA_COMENTARIO_INSTAGRAM))
    body: { texto: string },
  ): Promise<{ id: string }> {
    return this.comentarios.comentar(id, body.texto);
  }

  @Post(':id/respuestas')
  @Roles('admin', 'empleado')
  responder(
    @Param('id', IdMetaPipe) id: string,
    @Body(new ValidarBodyPipe(ESQUEMA_COMENTARIO_INSTAGRAM))
    body: { texto: string },
  ): Promise<{ id: string }> {
    return this.comentarios.responder(id, body.texto);
  }

  @Patch(':id')
  @Roles('admin', 'empleado')
  ocultar(
    @Param('id', IdMetaPipe) id: string,
    @Body(new ValidarBodyPipe(ESQUEMA_OCULTAR_COMENTARIO))
    body: { oculto: boolean },
  ): Promise<ResultadoComentarioDto> {
    return this.comentarios.ocultar(id, body.oculto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles('admin', 'empleado')
  eliminar(@Param('id', IdMetaPipe) id: string): Promise<void> {
    return this.comentarios.eliminar(id);
  }
}
