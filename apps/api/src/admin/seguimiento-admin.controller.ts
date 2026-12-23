import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { RolesGuard } from '../auth/roles.guard';
import type { UsuarioAutenticado } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UsuarioActual } from '../auth/usuario.decorator';
import { UuidPipe } from '../common/pipes/uuid.pipe';
import { ValidarBodyPipe } from '../common/pipes/validar-body.pipe';
import {
  ESQUEMA_ARCHIVO_CONVERSACION,
  ESQUEMA_ESTADO_CONVERSACION,
  ESQUEMA_MENSAJE_CONVERSACION,
  ESQUEMA_SEGUIMIENTO_CONFIG,
} from './esquemas';
import {
  MensajesRecientesService,
  type MensajeRecienteDto,
} from './mensajes-recientes.service';
import { SeguimientoAdminService } from './seguimiento-admin.service';
import type {
  ConfiguracionSeguimientoDto,
  EstadoConversacionDto,
} from './seguimiento-admin.service';
import type {
  ConversacionCompleta,
  MensajeConversacion,
} from '../mensajeria/conversaciones.tipos';
import type { EntradaArchivo } from '../mensajeria/archivo-saliente';
import type { MedioMensajeDto } from '../mensajeria/archivos-chat.service';

@Controller('admin/seguimiento')
@UseGuards(RolesGuard)
export class SeguimientoAdminController {
  constructor(
    private readonly seguimiento: SeguimientoAdminService,
    private readonly recientes: MensajesRecientesService,
  ) {}

  @Get('mensajes')
  @Roles('admin', 'empleado')
  listarMensajesRecientes(): Promise<MensajeRecienteDto[]> {
    return this.recientes.listar();
  }

  @Get('configuracion')
  @Roles('admin', 'empleado')
  obtenerConfiguracion(): Promise<ConfiguracionSeguimientoDto> {
    return this.seguimiento.obtenerConfiguracionSeguimiento();
  }

  @Patch('configuracion')
  @Roles('admin', 'empleado')
  actualizarConfiguracion(
    @Body(new ValidarBodyPipe(ESQUEMA_SEGUIMIENTO_CONFIG))
    body: {
      recordatorio_minutos: number;
      oferta_minutos: number;
    },
  ): Promise<ConfiguracionSeguimientoDto> {
    return this.seguimiento.actualizarConfiguracionSeguimiento(
      Number(body.recordatorio_minutos),
      Number(body.oferta_minutos),
    );
  }

  @Get('conversaciones')
  @Roles('admin', 'empleado')
  listarConversaciones(): Promise<ConversacionCompleta[]> {
    return this.seguimiento.listarConversacionesBot();
  }

  @Patch('conversaciones/:id')
  @Roles('admin', 'empleado')
  actualizarEstadoConversacion(
    @Param('id', UuidPipe) id: string,
    @Body(new ValidarBodyPipe(ESQUEMA_ESTADO_CONVERSACION))
    body: { estado: string },
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<EstadoConversacionDto> {
    return this.seguimiento.actualizarEstadoConversacion(
      id,
      body.estado,
      usuario,
    );
  }

  @Get('conversaciones/:id/mensajes')
  @Roles('admin', 'empleado')
  listarMensajes(
    @Param('id', UuidPipe) id: string,
  ): Promise<MensajeConversacion[]> {
    return this.seguimiento.listarMensajesConversacion(id);
  }

  @Post('conversaciones/:id/mensajes')
  @Roles('admin', 'empleado')
  enviarMensajeHumano(
    @Param('id', UuidPipe) id: string,
    @Body(new ValidarBodyPipe(ESQUEMA_MENSAJE_CONVERSACION))
    body: { texto: string },
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<MensajeConversacion> {
    return this.seguimiento.enviarMensajeHumano(id, body.texto, usuario.id);
  }

  @Post('conversaciones/:id/archivos')
  @Roles('admin', 'empleado')
  enviarArchivo(
    @Param('id', UuidPipe) id: string,
    @Body(new ValidarBodyPipe(ESQUEMA_ARCHIVO_CONVERSACION))
    body: EntradaArchivo & { leyenda?: string },
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<MensajeConversacion> {
    return this.seguimiento.enviarArchivo(id, body, usuario.id);
  }

  @Post('conversaciones/:id/catalogo')
  @Roles('admin', 'empleado')
  enviarCatalogo(
    @Param('id', UuidPipe) id: string,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<MensajeConversacion> {
    return this.seguimiento.enviarCatalogo(id, usuario.id);
  }

  @Get('mensajes/:id/medio')
  @Roles('admin', 'empleado')
  obtenerMedio(@Param('id', UuidPipe) id: string): Promise<MedioMensajeDto> {
    return this.seguimiento.obtenerMedio(id);
  }
}
