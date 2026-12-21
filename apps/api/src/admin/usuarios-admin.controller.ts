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
  Put,
  UseGuards,
} from '@nestjs/common';
import { RolesGuard } from '../auth/roles.guard';
import type { UsuarioAutenticado } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UsuarioActual } from '../auth/usuario.decorator';
import { UuidPipe } from '../common/pipes/uuid.pipe';
import { ValidarBodyPipe } from '../common/pipes/validar-body.pipe';
import {
  ESQUEMA_ACTIVO_USUARIO,
  ESQUEMA_ASIGNAR_ROL,
  ESQUEMA_PERMISO_USUARIO,
} from './esquemas';
import { AREAS } from '../auth/areas';
import { BadRequestException } from '@nestjs/common';
import { AuditoriaPermisosService } from './auditoria-permisos.service';
import type { RegistroAuditoriaDto } from './auditoria-permisos.service';
import { PermisosUsuariosService } from './permisos-usuarios.service';
import type { AjustesDePermisos } from './permisos-usuarios.service';
import { UsuariosAdminService } from './usuarios-admin.service';
import type {
  AsignarRolInput,
  UsuarioStaffDto,
} from './usuarios-admin.service';

@Controller('admin')
@UseGuards(RolesGuard)
export class UsuariosAdminController {
  constructor(
    private readonly usuarios: UsuariosAdminService,
    private readonly permisos: PermisosUsuariosService,
    private readonly auditoria: AuditoriaPermisosService,
  ) {}

  @Get('perfil')
  @Roles('admin', 'empleado', 'mesero', 'domiciliario', 'cocina')
  async obtenerPerfil(
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<UsuarioAutenticado & { permisos: AjustesDePermisos }> {
    return { ...usuario, permisos: await this.permisos.deUsuario(usuario.id) };
  }

  @Get('usuarios')
  @Roles('admin')
  listar(): Promise<UsuarioStaffDto[]> {
    return this.usuarios.listarUsuarios();
  }

  @Post('usuarios')
  @Roles('admin')
  asignarRol(
    @Body(new ValidarBodyPipe(ESQUEMA_ASIGNAR_ROL))
    body: AsignarRolInput,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<UsuarioStaffDto> {
    return this.usuarios.asignarRol(body, usuario);
  }

  @Delete('usuarios/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles('admin')
  quitarRol(
    @Param('id', UuidPipe) id: string,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<void> {
    return this.usuarios.quitarRol(id, usuario);
  }

  // Suspender conserva la cuenta y el historial; quitar el rol los borra del panel.
  @Patch('usuarios/:id')
  @Roles('admin')
  async cambiarActivo(
    @Param('id', UuidPipe) id: string,
    @Body(new ValidarBodyPipe(ESQUEMA_ACTIVO_USUARIO))
    body: { activo: boolean },
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<{ id: string; activo: boolean }> {
    await this.permisos.cambiarActivo(usuario, id, body.activo);
    return { id, activo: body.activo };
  }

  // Idempotente: fija el ajuste de un área; `acceso: null` lo borra.
  @Put('usuarios/:id/permisos/:area')
  @HttpCode(HttpStatus.OK)
  @Roles('admin')
  fijarPermiso(
    @Param('id', UuidPipe) id: string,
    @Param('area') area: string,
    @Body(new ValidarBodyPipe(ESQUEMA_PERMISO_USUARIO))
    body: { acceso: boolean | null },
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<AjustesDePermisos> {
    if (!(AREAS as readonly string[]).includes(area)) {
      throw new BadRequestException('Esa área no existe.');
    }
    return this.permisos.fijar(usuario, id, area, body.acceso);
  }

  @Get('auditoria-permisos')
  @Roles('admin')
  auditoriaPermisos(): Promise<RegistroAuditoriaDto[]> {
    return this.auditoria.listar();
  }
}
