import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import type { UsuarioAutenticado } from '../auth/roles.guard';
import { UsuarioActual } from '../auth/usuario.decorator';
import { UuidPipe } from '../common/pipes/uuid.pipe';
import { ValidarBodyPipe } from '../common/pipes/validar-body.pipe';
import { ESQUEMA_CANCELAR_SALON, ESQUEMA_PEDIDO_SALON } from './esquemas';
import type { CrearPedidoSalonInput, PedidoSalonDto } from './salon-reglas';
import { SalonService } from './salon.service';

/**
 * Lo único del panel que escribe un mesero. Las rutas de la caja
 * (`/admin/ventas`, `/admin/pedidos`) siguen cerradas para ese rol: dejan
 * cambiar precios, descontar, cobrar y ver los datos de los clientes.
 */
@Controller('admin/salon/pedidos')
@UseGuards(RolesGuard)
export class SalonController {
  constructor(private readonly salon: SalonService) {}

  @Get()
  @Roles('admin', 'empleado', 'mesero')
  listar(
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<PedidoSalonDto[]> {
    return this.salon.listar(usuario.id);
  }

  @Post()
  @Roles('admin', 'empleado', 'mesero')
  crear(
    // `items` son líneas anidadas: el service las valida una por una.
    @Body(new ValidarBodyPipe(ESQUEMA_PEDIDO_SALON))
    body: CrearPedidoSalonInput,
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<PedidoSalonDto> {
    return this.salon.crear(body, usuario.id);
  }

  @Patch(':id')
  @Roles('admin', 'empleado', 'mesero')
  cancelar(
    @Param('id', UuidPipe) id: string,
    // Valida que el único cambio pedido sea `estado: 'cancelado'`.
    @Body(new ValidarBodyPipe(ESQUEMA_CANCELAR_SALON))
    _body: { estado: 'cancelado' },
    @UsuarioActual() usuario: UsuarioAutenticado,
  ): Promise<PedidoSalonDto> {
    return this.salon.cancelar(id, usuario.id);
  }
}
