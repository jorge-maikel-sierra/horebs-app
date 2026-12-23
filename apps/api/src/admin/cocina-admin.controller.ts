import { Body, Controller, Get, Param, Patch, UseGuards } from '@nestjs/common';
import { RolesGuard } from '../auth/roles.guard';
import type { UsuarioAutenticado } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UsuarioActual } from '../auth/usuario.decorator';
import { UuidPipe } from '../common/pipes/uuid.pipe';
import { ValidarBodyPipe } from '../common/pipes/validar-body.pipe';
import { CocinaAdminService } from './cocina-admin.service';
import { PedidosAdminService } from './pedidos-admin.service';
import { ESQUEMA_ESTADO_COCINA } from './esquemas';
import type { PedidoCocinaDto } from './cocina';

/**
 * Lo único que hace el rol `cocina`: ver la cola y mover el pedido por su tramo.
 * Por eso tiene su propio PATCH: el de `/admin/pedidos/:id` también edita precios
 * y devuelve el pedido completo, con teléfono y dirección.
 */
@Controller('admin/cocina')
@UseGuards(RolesGuard)
export class CocinaAdminController {
  constructor(
    private readonly cocina: CocinaAdminService,
    private readonly pedidos: PedidosAdminService,
  ) {}

  @Get('pedidos')
  @Roles('admin', 'empleado', 'cocina')
  listar(): Promise<PedidoCocinaDto[]> {
    return this.cocina.listarPedidos();
  }

  @Patch('pedidos/:id')
  @Roles('admin', 'empleado', 'cocina')
  async cambiarEstado(
    @Param('id', UuidPipe) id: string,
    @Body(new ValidarBodyPipe(ESQUEMA_ESTADO_COCINA))
    body: { estado: string },
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<{ id: string; estado: string }> {
    await this.pedidos.editarPedido(id, { estado: body.estado }, usuario.id);
    return { id, estado: body.estado };
  }
}
