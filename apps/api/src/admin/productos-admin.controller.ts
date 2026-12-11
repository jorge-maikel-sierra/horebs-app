import { Body, Controller, Get, Param, Patch, UseGuards } from '@nestjs/common';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { UuidPipe } from '../common/pipes/uuid.pipe';
import { ValidarBodyPipe } from '../common/pipes/validar-body.pipe';
import {
  ProductosAdminService,
  type ProductoAdminDto,
} from './productos-admin.service';
import { ESQUEMA_ACTIVO_COMBO, ESQUEMA_EDITAR_VARIANTE } from './esquemas';

@Controller('admin/productos')
@UseGuards(RolesGuard)
export class ProductosAdminController {
  constructor(private readonly productos: ProductosAdminService) {}

  @Get()
  @Roles('admin', 'empleado')
  listar(): Promise<ProductoAdminDto[]> {
    return this.productos.listar();
  }

  // Agotar un producto lo puede hacer quien esté en caja o cocina.
  @Patch(':id')
  @Roles('admin', 'empleado')
  cambiarActivo(
    @Param('id', UuidPipe) id: string,
    @Body(new ValidarBodyPipe(ESQUEMA_ACTIVO_COMBO)) body: { activo: boolean },
  ): Promise<ProductoAdminDto> {
    return this.productos.cambiarActivo(id, body.activo);
  }

  // Cambiar un precio solo lo hace el dueño.
  @Patch(':id/variantes/:varianteId')
  @Roles('admin')
  editarVariante(
    @Param('id', UuidPipe) id: string,
    @Param('varianteId', UuidPipe) varianteId: string,
    @Body(new ValidarBodyPipe(ESQUEMA_EDITAR_VARIANTE))
    body: { precio?: number; activo?: boolean },
  ): Promise<ProductoAdminDto> {
    return this.productos.editarVariante(id, varianteId, body);
  }
}
